// backend/engines/traceEngine.js
// Custom Code Tracing Engine — NO AI, uses actual code execution
// Python  → sys.settrace() hook captures every line + variables
// JS     → injects __trace() calls after each statement
// Java   → injects System.out.println trace after each statement
// C      → injects printf trace after each statement
// C++    → injects printf trace after each statement
// All instrumented code is sent to Judge0 (self-hosted) for execution.
// Trace data is extracted from stdout and returned as structured JSON.

const axios = require('axios');

const JUDGE0_URL = 'http://localhost:2358/submissions?base64_encoded=false&wait=true';

// Judge0 Language IDs
const LANG_MAP = {
  python: 71,   // Python 3.8.1
  javascript: 63,   // Node.js 12.14.0
  java: 62,   // OpenJDK 14.0.1
  c: 50,   // GCC 9.2.0
  cpp: 54,   // GCC 9.2.0 (C++)
};

const MAX_STEPS = 60;

// ─── MARKERS ─────────────────────────────────────────────────────────────────
const TRACE_START = '===__CODEOSCOPE_TRACE_START__===';
const TRACE_END = '===__CODEOSCOPE_TRACE_END__===';

// ─── PYTHON INSTRUMENTOR ────────────────────────────────────────────────────
// Uses sys.settrace() — the official CPython debug hook.
// Fires a callback on every line, giving access to locals + line numbers.
// No modification to user code needed — we compile it separately.
function instrumentPython(userCode) {
  // Base64-encode user code so we don't have to worry about escaping
  const b64 = Buffer.from(userCode, 'utf-8').toString('base64');

  return `
import sys, json, base64, io, builtins

# ─── Setup ────────────────────────────────────────────────────────────────
_steps = []
_output_parts = []
_MAX = ${MAX_STEPS}
_orig_print = builtins.print

def _custom_print(*args, **kwargs):
    buf = io.StringIO()
    kw = dict(kwargs)
    kw['file'] = buf
    _orig_print(*args, **kw)
    _output_parts.append(buf.getvalue())

builtins.print = _custom_print

def _serialize(val, depth=0):
    if depth > 3:
        return str(val)
    try:
        if val is None:
            return None
        elif isinstance(val, bool):
            return val
        elif isinstance(val, (int, float)):
            return val
        elif isinstance(val, str):
            return val
        elif isinstance(val, (list, tuple)):
            return [_serialize(x, depth+1) for x in val[:50]]
        elif isinstance(val, dict):
            return {str(k): _serialize(v, depth+1) for k, v in list(val.items())[:20]}
        elif isinstance(val, set):
            return [_serialize(x, depth+1) for x in list(val)[:50]]
        else:
            return str(val)
    except:
        return str(val)

# ─── Trace function ──────────────────────────────────────────────────────
def _tracer(frame, event, arg):
    if len(_steps) >= _MAX:
        return None

    # Only trace user code (compiled with filename '__user__')
    if frame.f_code.co_filename != '__user__':
        return _tracer

    if event not in ('line', 'call', 'return'):
        return _tracer

    func_name = frame.f_code.co_name
    if func_name.startswith('_'):
        return _tracer

    # Capture local variables (skip private/internal)
    loc = {}
    for k, v in frame.f_locals.items():
        if not k.startswith('_') and k not in ('builtins', '__builtins__'):
            loc[k] = _serialize(v)

    step = {
        'step': len(_steps) + 1,
        'line': frame.f_lineno,
        'event': event,
        'func': func_name if func_name != '<module>' else '__global__',
        'locals': loc,
        'stdout': ''.join(_output_parts),
    }

    # For return events, capture return value
    if event == 'return' and arg is not None:
        step['returnValue'] = _serialize(arg)

    _steps.append(step)
    return _tracer

# ─── Execute user code with tracing ──────────────────────────────────────
_user_source = base64.b64decode('${b64}').decode('utf-8')
_user_code = compile(_user_source, '__user__', 'exec')

_user_globals = {'__builtins__': builtins, '__name__': '__main__'}

try:
    sys.settrace(_tracer)
    exec(_user_code, _user_globals)
except Exception as _e:
    _steps.append({
        'step': len(_steps) + 1,
        'line': -1,
        'event': 'exception',
        'func': '__global__',
        'locals': {},
        'stdout': ''.join(_output_parts),
        'error': str(_e),
    })
finally:
    sys.settrace(None)
    builtins.print = _orig_print

# ─── Output trace data ──────────────────────────────────────────────────
_orig_print('${TRACE_START}')
_orig_print(json.dumps(_steps))
_orig_print('${TRACE_END}')
`.trim();
}

// ─── CONTROL BLOCK NORMALIZER ────────────────────────────────────────────────
// Safely wraps single-statement if/else if/else/while/for blocks in { ... }
// so trace injections never separate 'if' from 'else' or break control structures.
function normalizeControlBlocks(userCode) {
  const lines = userCode.split('\n');
  const normalized = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    const trimmed = line.trim();

    // Match single-line control statement without braces, e.g. "if (x) return y;" or "else x = 1;"
    const singleMatch = trimmed.match(/^((?:else\s+if|if|while|for)\s*\([^)]*\)|else)\s+(?!\{)(.+;?)$/);

    if (singleMatch) {
      const leadingSpace = line.slice(0, line.indexOf(trimmed[0]));
      const header = singleMatch[1];
      const body = singleMatch[2];
      line = `${leadingSpace}${header} { ${body} }`;
    } else {
      // Check multi-line control statement missing braces: header on line i, statement on line i+1
      const headerMatch = trimmed.match(/^((?:else\s+if|if|while|for)\s*\([^)]*\)|else)$/);
      if (headerMatch && i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        const nextTrimmed = nextLine.trim();
        if (nextTrimmed && !nextTrimmed.startsWith('{') && !nextTrimmed.startsWith('//')) {
          const leadingSpace = line.slice(0, line.indexOf(trimmed[0]));
          line = `${line} {`;
          lines[i + 1] = `${lines[i + 1]} }`;
        }
      }
    }

    normalized.push(line);
  }

  return normalized.join('\n');
}

// ─── JAVASCRIPT INSTRUMENTOR ────────────────────────────────────────────────
function instrumentJavaScript(userCode) {
  const normalizedCode = normalizeControlBlocks(userCode);
  const lines = normalizedCode.split('\n');
  const origLines = userCode.split('\n');

  // Extract declared variable names safely
  const varNames = new Set();
  for (const line of lines) {
    const trimmed = line.trim();
    const matches = trimmed.matchAll(/(?:let|const|var)\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/g);
    for (const m of matches) {
      if (m[1]) varNames.add(m[1]);
    }
    const funcMatch = trimmed.match(/function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)/);
    if (funcMatch) varNames.add(funcMatch[1]);
  }

  const varList = [...varNames];
  const captureVars = varList.map(v =>
    `try { if (typeof ${v} !== 'undefined') __vars["${v}"] = ${v}; } catch(e) {}`
  ).join('\n  ');

  let instrumented = `
var __steps = [];
var __output = [];
var __MAX = ${MAX_STEPS};
var __origLog = console.log;
console.log = function() {
  var args = Array.prototype.slice.call(arguments);
  __output.push(args.map(function(a){ return typeof a === 'object' ? JSON.stringify(a) : String(a); }).join(' ') + '\\n');
};

function __trace(lineNum) {
  if (__steps.length >= __MAX) return;
  var __vars = {};
  ${captureVars}
  __steps.push({
    step: __steps.length + 1,
    line: lineNum,
    event: 'line',
    func: '__global__',
    locals: JSON.parse(JSON.stringify(__vars)),
    stdout: __output.join('')
  });
}
`;

  let lastTraceLine = 1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    const lineNum = Math.min(i + 1, origLines.length);

    const skipPreTrace =
      !trimmed ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('}') ||
      trimmed.startsWith('{') ||
      trimmed.startsWith('else') ||
      trimmed.startsWith('catch') ||
      trimmed.startsWith('finally') ||
      trimmed.startsWith('case ') ||
      trimmed.startsWith('default:') ||
      trimmed.startsWith('function ');

    if (!skipPreTrace) {
      instrumented += `__trace(${lineNum});\n`;
      lastTraceLine = lineNum;
    }
    instrumented += line + '\n';
  }

  // One final trace AFTER the last statement so any output printed at the very
  // end of the program (e.g. a trailing console.log) shows up in the last step.
  instrumented += `__trace(${lastTraceLine});\n`;

  instrumented += `
console.log = __origLog;
console.log('${TRACE_START}');
console.log(JSON.stringify(__steps));
console.log('${TRACE_END}');
`;

  return instrumented;
}

// ─── SCOPE TRACKER ────────────────────────────────────────────────────────────
// Tracks which variables are in scope while walking main(), so the injected
// __trace calls only reference variables that actually exist at that line.
function createScopeTracker() {
  const vars = new Map();
  const depths = [];
  let depth = 0;
  return {
    add(name, info) {
      if (!vars.has(name)) {
        vars.set(name, info);
        if (!depths[depth]) depths[depth] = [];
        depths[depth].push(name);
      }
    },
    enterScope() {
      if (++depth > 30) depth = 30;
    },
    exitScope() {
      if (depth <= 0) return;
      const names = depths[depth] || [];
      for (const n of names) vars.delete(n);
      depths[depth] = [];
      depth--;
    },
    get() { return Array.from(vars.values()); },
  };
}

function updateBraceDepth(line, tracker) {
  for (const ch of line) {
    if (ch === '{') tracker.enterScope();
    else if (ch === '}') tracker.exitScope();
  }
}

// ─── JAVA INSTRUMENTOR ─────────────────────────────────────────────────────
function scanJavaDeclarations(line, tracker) {
  const re = /\b(String|int|long|short|byte|double|float|char|boolean)\s*(\[\s*\]\s*)*\s+([a-zA-Z_]\w*)/g;
  let m;
  while ((m = re.exec(line))) {
    const name = m[3];
    const type = m[1];
    const after = line.slice(m.index + m[0].length).trimStart();
    if (after.startsWith('(')) continue; // method signature / call, not a var
    const isArray = (m[2] && m[2].length > 0) || after.startsWith('[');
    const kind = isArray ? 'array' : (type === 'String' ? 'str' : 'num');
    tracker.add(name, { name, kind });
  }
}

function buildJavaTraceCall(userLine, tracker) {
  const vars = tracker.get();
  if (vars.length === 0) return `      __trace(${userLine});`;
  const parts = vars.map((v) =>
    v.kind === 'array'
      ? `"${v.name}", __arrToString(${v.name})`
      : `"${v.name}", ${v.name}`
  );
  return `      __trace(${userLine}, ${parts.join(', ')});`;
}

function instrumentJava(userCode) {
  const normalizedCode = normalizeControlBlocks(userCode);
  const lines = normalizedCode.split('\n');

  const helperCode = `
    static java.util.ArrayList<String> __steps = new java.util.ArrayList<>();
    static int __stepCount = 0;
    static java.io.ByteArrayOutputStream __outBuf = new java.io.ByteArrayOutputStream();
    static java.io.PrintStream __realOut = System.out;
    static int __lastLine = 0;

    static {
      System.setOut(new java.io.PrintStream(__outBuf));
    }

    static String __json(String _s) {
      if (_s == null) return "null";
      StringBuilder _sb = new StringBuilder();
      _sb.append('"');
      for (int _i = 0; _i < _s.length(); _i++) {
        char _c = _s.charAt(_i);
        if (_c == '"') { _sb.append("\\\\"); _sb.append('"'); }
        else if (_c == '\\\\') { _sb.append("\\\\"); _sb.append('\\\\'); }
        else if (_c == '\\n') { _sb.append("\\\\"); _sb.append('n'); }
        else if (_c == '\\r') { _sb.append("\\\\"); _sb.append('r'); }
        else if (_c == '\\t') { _sb.append("\\\\"); _sb.append('t'); }
        else { _sb.append(_c); }
      }
      _sb.append('"');
      return _sb.toString();
    }

    static String __arrToString(java.lang.Object _a) {
      if (_a instanceof int[]) return java.util.Arrays.toString((int[])_a);
      if (_a instanceof long[]) return java.util.Arrays.toString((long[])_a);
      if (_a instanceof short[]) return java.util.Arrays.toString((short[])_a);
      if (_a instanceof byte[]) return java.util.Arrays.toString((byte[])_a);
      if (_a instanceof char[]) return java.util.Arrays.toString((char[])_a);
      if (_a instanceof float[]) return java.util.Arrays.toString((float[])_a);
      if (_a instanceof double[]) return java.util.Arrays.toString((double[])_a);
      if (_a instanceof boolean[]) return java.util.Arrays.toString((boolean[])_a);
      if (_a instanceof java.lang.Object[]) return java.util.Arrays.deepToString((java.lang.Object[])_a);
      if (_a instanceof String[]) return java.util.Arrays.toString((String[])_a);
      return String.valueOf(_a);
    }

    static void __trace(int _line, java.lang.Object... _kv) {
      if (__stepCount >= ${MAX_STEPS}) return;
      __stepCount++;
      __lastLine = _line;
      StringBuilder _s = new StringBuilder();
      _s.append("{\\"step\\":").append(__stepCount);
      _s.append(",\\"line\\":").append(_line);
      _s.append(",\\"event\\":\\"line\\",\\"func\\":\\"main\\",\\"locals\\":{");
      for (int _i = 0; _i + 1 < _kv.length; _i += 2) {
        if (_i > 0) _s.append(',');
        _s.append(__json(String.valueOf(_kv[_i]))).append(':');
        java.lang.Object _val = _kv[_i + 1];
        if (_val instanceof java.lang.Number || _val instanceof java.lang.Boolean) _s.append(_val);
        else _s.append(__json(String.valueOf(_val)));
      }
      _s.append("},\\"stdout\\":").append(__json(__outBuf.toString())).append('}');
      __steps.add(_s.toString());
    }

    static void __finishTrace() {
      __trace(__lastLine);
      __realOut.println("${TRACE_START}");
      __realOut.println("[" + String.join(",", __steps) + "]");
      __realOut.println("${TRACE_END}");
    }
  `;

  const finalLines = [];
  const tracker = createScopeTracker();
  let classOpened = false;
  let inMain = false;
  let mainBraceCount = 0;
  let mainEndIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!classOpened && /public\s+class\s+\w+\s*\{/.test(trimmed)) {
      if (/\bmain\s*\(/.test(trimmed)) {
        // Single-line class + main: insert helpers right after the class's opening
        // brace so they stay inside the class (avoids a top-level-member compile error).
        const braceIdx = line.indexOf('{');
        finalLines.push(line.slice(0, braceIdx + 1));
        finalLines.push(...helperCode.split('\n'));
        finalLines.push(line.slice(braceIdx + 1));
      } else {
        finalLines.push(line);
        finalLines.push(...helperCode.split('\n'));
      }
      classOpened = true;
      continue;
    }

    if (/\bmain\s*\(/.test(trimmed)) {
      inMain = true;
    }

    if (inMain) {
      for (const ch of trimmed) {
        if (ch === '{') mainBraceCount++;
        if (ch === '}') mainBraceCount--;
      }

      const skipPreTrace =
        !trimmed ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/*') ||
        trimmed.startsWith('*') ||
        trimmed.startsWith('}') ||
        trimmed.startsWith('{') ||
        trimmed.startsWith('else') ||
        trimmed.startsWith('catch') ||
        trimmed.startsWith('finally') ||
        trimmed.startsWith('case ') ||
        trimmed.startsWith('default:') ||
        /\bmain\s*\(/.test(trimmed) ||
        trimmed.includes('static void') ||
        trimmed.includes('__trace') ||
        trimmed.includes('__steps') ||
        trimmed.includes('__finish');

      if (!skipPreTrace) {
        finalLines.push(buildJavaTraceCall(i + 1, tracker));
      }
      finalLines.push(line);

      if (mainBraceCount === 0 && trimmed.includes('}')) {
        inMain = false;
        mainEndIndex = finalLines.length - 1;
      }

      updateBraceDepth(trimmed, tracker);
      if (!/\bmain\s*\(/.test(trimmed)) {
        scanJavaDeclarations(trimmed, tracker);
      }
    } else {
      finalLines.push(line);
    }
  }

  if (mainEndIndex !== -1 && !finalLines.some((l) => l.includes('__finishTrace();'))) {
    const targetLine = finalLines[mainEndIndex];
    if (targetLine.includes('main(') && targetLine.includes('}')) {
      const lastBraceIdx = targetLine.lastIndexOf('}');
      finalLines[mainEndIndex] = targetLine.slice(0, lastBraceIdx) + ' __finishTrace(); }';
    } else {
      finalLines.splice(mainEndIndex, 0, '      __finishTrace();');
    }
  }

  return finalLines.join('\n');
}

// ─── C & C++ INSTRUMENTORS ──────────────────────────────────────────────────
function scanCDeclarations(line, tracker, isCpp = false) {
  const types = isCpp
    ? 'int|long|char|float|double|bool|size_t|std::string|string'
    : 'int|long|char|float|double|bool|size_t';
  const re = new RegExp(`\\b(unsigned\\s+)?(long\\s+)?(${types})\\s+(\\*+)?\\s*([a-zA-Z_]\\w*)`, 'g');
  let m;
  while ((m = re.exec(line))) {
    const name = m[5];
    const type = m[3];
    const ptr = m[4] || '';
    const after = line.slice(m.index + m[0].length).trimStart();
    if (after.startsWith('(')) continue; // function decl / call, not a var
    const isArr = after.startsWith('[');
    if (type === 'std::string' || type === 'string') { tracker.add(name, { name, kind: 'str', cxx: true }); continue; }
    if (ptr) {
      tracker.add(name, { name, kind: type === 'char' ? 'str' : 'num' });
      continue;
    }
    if (type === 'char') { tracker.add(name, { name, kind: isArr ? 'str' : 'num' }); continue; }
    if (type === 'float' || type === 'double') { tracker.add(name, { name, kind: isArr ? 'dblArr' : 'dbl', elType: type === 'double' ? 'double' : 'float' }); continue; }
    if (isArr) { tracker.add(name, { name, kind: 'intArr', elType: type === 'long' ? 'long' : (type === 'size_t' ? 'size_t' : (type === 'bool' ? 'bool' : 'int')) }); continue; }
    tracker.add(name, { name, kind: 'num' });
  }
}

function cVarCode(v) {
  switch (v.kind) {
    case 'dbl': return `  __cat_dbl(${v.name});`;
    case 'str': return v.cxx ? `  __qstr(${v.name}.c_str());` : `  __qstr(${v.name});`;
    case 'intArr': return `  __cat_int_arr(${v.name}, (int)(sizeof(${v.name}) / sizeof(${v.elType})));`;
    case 'dblArr': return `  __cat_dbl_arr(${v.name}, (int)(sizeof(${v.name}) / sizeof(${v.elType})));`;
    default: return `  __cat_int((long long)(${v.name}));`;
  }
}

function buildCTraceCall(userLine, tracker) {
  const vars = tracker.get();
  const out = ['  __tb[0] = 0;'];
  vars.forEach((v, i) => {
    if (i > 0) out.push('  __cat(",");');
    out.push(`  __cat(${JSON.stringify(`"${v.name}":`)});`);
    out.push(cVarCode(v));
  });
  out.push(`  __trace(${userLine});`);
  return out.join('\n');
}

function instrumentC(userCode, isCpp = false) {
  const normalizedCode = normalizeControlBlocks(userCode);
  // Emitted as its own block right before main() — never prepended to the user
  // source, so original line numbers stay intact. Duplicate standard includes
  // are harmless (include guards).
  let preamble = isCpp
    ? '#include <iostream>\n#include <string>\n#include <algorithm>\n#include <cstdio>\n#include <cstring>\n#include <cstdlib>\n#include <vector>\n'
    : '#include <stdio.h>\n#include <string.h>\n#include <stdlib.h>\n#include <stdarg.h>\n';
  if (userCode.includes('#include <bits/stdc++.h>')) preamble = '';

  const traceHeader = `
int __step_count = 0;
char __steps_buf[262144] = "[";
int __steps_first = 1;
char __tb[2048] = "";
int __last_line = 0;
char __out_buf[262144] = "";
int __out_len = 0;
char __outj[65536] = "";

static void __cat(const char* _s) {
  if (!_s) return;
  strncat(__tb, _s, sizeof(__tb) - strlen(__tb) - 1);
}

static void __cat_int(long long _v) {
  char _b[40];
  snprintf(_b, sizeof(_b), "%lld", _v);
  __cat(_b);
}

static void __cat_dbl(double _v) {
  char _b[64];
  snprintf(_b, sizeof(_b), "%g", _v);
  __cat(_b);
}

static void __cat_int_arr(const int* _a, int _n) {
  int _i;
  __cat("[");
  for (_i = 0; _i < _n; _i++) {
    if (_i) __cat(",");
    __cat_int((long long)_a[_i]);
  }
  __cat("]");
}

static void __cat_dbl_arr(const double* _a, int _n) {
  int _i;
  __cat("[");
  for (_i = 0; _i < _n; _i++) {
    if (_i) __cat(",");
    __cat_dbl(_a[_i]);
  }
  __cat("]");
}

static void __qstr_to(char* _dst, int _dstsize, const char* _s) {
  int _j = strlen(_dst);
  if (!_s) {
    if (_j + 4 < _dstsize) {
      _dst[_j] = 'n'; _dst[_j + 1] = 'u'; _dst[_j + 2] = 'l';
      _dst[_j + 3] = 'l'; _dst[_j + 4] = 0;
    }
    return;
  }
  _dst[_j++] = 34;
  for (int _i = 0; _s[_i] && _j < _dstsize - 2; _i++) {
    unsigned char _c = (unsigned char)_s[_i];
    if (_c == 34 || _c == 92) { if (_j + 1 < _dstsize - 2) { _dst[_j++] = 92; _dst[_j++] = _c; } }
    else if (_c == 10) { if (_j + 1 < _dstsize - 2) { _dst[_j++] = 92; _dst[_j++] = 'n'; } }
    else if (_c == 13) { if (_j + 1 < _dstsize - 2) { _dst[_j++] = 92; _dst[_j++] = 'r'; } }
    else if (_c == 9) { if (_j + 1 < _dstsize - 2) { _dst[_j++] = 92; _dst[_j++] = 't'; } }
    else _dst[_j++] = (char)_c;
  }
  if (_j < _dstsize - 1) {
    _dst[_j++] = 34;
    _dst[_j] = 0;
  }
}

static void __qstr(const char* _s) {
  __qstr_to(__tb, sizeof(__tb), _s);
}

static void __append_step(int _line) {
  char _stepbuf[16384];
  char _q = '"';
  __outj[0] = 0;
  __qstr_to(__outj, sizeof(__outj), __out_buf);
  snprintf(_stepbuf, sizeof(_stepbuf),
    "%s{%cstep%c:%d,%cline%c:%d,%cevent%c:%cline%c,%cfunc%c:%cmain%c,%clocals%c:{%s},%cstdout%c:%s}",
    __steps_first ? "" : ",", _q, _q, __step_count, _q, _q, _line,
    _q, _q, _q, _q, _q, _q, _q, _q, _q, _q, __tb, _q, _q, __outj);
  strncat(__steps_buf, _stepbuf, sizeof(__steps_buf) - strlen(__steps_buf) - 1);
  __steps_first = 0;
  __tb[0] = 0;
}

static void __trace(int _line) {
  if (__step_count >= ${MAX_STEPS}) return;
  __step_count++;
  __last_line = _line;
  __append_step(_line);
}

static void __finish_trace() {
  if (__step_count < ${MAX_STEPS}) {
    __step_count++;
    __append_step(__last_line);
  }
  strncat(__steps_buf, "]", sizeof(__steps_buf) - strlen(__steps_buf) - 1);
  fputs("${TRACE_START}\\n", stdout);
  fputs(__steps_buf, stdout);
  fputs("\\n${TRACE_END}\\n", stdout);
  fflush(stdout);
}
`;

  const captureHeader = `
static int __codeoscope_printf(const char* _fmt, ...);
static int __codeoscope_puts(const char* _s);
static int __codeoscope_putchar(int _c);
static int __codeoscope_fprintf(FILE* _f, const char* _fmt, ...);

#define printf(...) __codeoscope_printf(__VA_ARGS__)
#define puts(...) __codeoscope_puts(__VA_ARGS__)
#define putchar(...) __codeoscope_putchar(__VA_ARGS__)
#define fprintf(...) __codeoscope_fprintf(__VA_ARGS__)

static int __codeoscope_printf(const char* _fmt, ...) {
  va_list _ap;
  va_start(_ap, _fmt);
  char _tmp[4096];
  int _n = vsnprintf(_tmp, sizeof(_tmp), _fmt, _ap);
  va_end(_ap);
  if (_n < 0) _n = 0;
  if (_n > (int)sizeof(_tmp) - 1) _n = (int)sizeof(_tmp) - 1;
  int _room = (int)sizeof(__out_buf) - __out_len - 1;
  if (_room > 0) {
    int _cp = _n < _room ? _n : _room;
    memcpy(__out_buf + __out_len, _tmp, _cp);
    __out_len += _cp;
    __out_buf[__out_len] = 0;
  }
  fwrite(_tmp, 1, _n, stdout);
  return _n;
}

static int __codeoscope_puts(const char* _s) {
  __codeoscope_printf("%s\\n", _s ? _s : "");
  return 0;
}

static int __codeoscope_putchar(int _c) {
  char _b[2];
  _b[0] = (char)_c;
  _b[1] = 0;
  __codeoscope_printf("%s", _b);
  return _c;
}

static int __codeoscope_fprintf(FILE* _f, const char* _fmt, ...) {
  va_list _ap;
  va_start(_ap, _fmt);
  char _tmp[4096];
  int _n = vsnprintf(_tmp, sizeof(_tmp), _fmt, _ap);
  va_end(_ap);
  if (_n < 0) _n = 0;
  if (_n > (int)sizeof(_tmp) - 1) _n = (int)sizeof(_tmp) - 1;
  if (_f == stdout) {
    int _room = (int)sizeof(__out_buf) - __out_len - 1;
    if (_room > 0) {
      int _cp = _n < _room ? _n : _room;
      memcpy(__out_buf + __out_len, _tmp, _cp);
      __out_len += _cp;
      __out_buf[__out_len] = 0;
    }
  }
  fwrite(_tmp, 1, _n, _f);
  return _n;
}
`;

  const lines = normalizedCode.split('\n');
  const finalLines = [];
  const tracker = createScopeTracker();
  let inMain = false;
  let mainBraceCount = 0;
  let mainEndIndex = -1;
  let headerEmitted = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!headerEmitted && /\bmain\s*\(/.test(trimmed)) {
      finalLines.push(preamble, traceHeader);
      if (!isCpp) finalLines.push(captureHeader);
      finalLines.push(line);
      headerEmitted = true;
      inMain = true;
      for (const ch of trimmed) {
        if (ch === '{') mainBraceCount++;
        if (ch === '}') mainBraceCount--;
      }
      if (mainBraceCount === 0 && trimmed.includes('}')) inMain = false;
      continue;
    }

    if (inMain) {
      for (const ch of trimmed) {
        if (ch === '{') mainBraceCount++;
        if (ch === '}') mainBraceCount--;
      }

      if (trimmed.startsWith('return')) {
        finalLines.push('  __finish_trace();');
      }

      const skipPreTrace =
        !trimmed ||
        trimmed.startsWith('//') ||
        trimmed.startsWith('/*') ||
        trimmed.startsWith('*') ||
        trimmed.startsWith('#') ||
        trimmed.startsWith('}') ||
        trimmed.startsWith('{') ||
        trimmed.startsWith('else') ||
        trimmed.startsWith('case ') ||
        trimmed.startsWith('default:') ||
        /\bmain\s*\(/.test(trimmed) ||
        trimmed.includes('__trace') ||
        trimmed.includes('__steps') ||
        trimmed.includes('__finish') ||
        trimmed.includes('__cat') ||
        trimmed.includes('__tb');

      if (!skipPreTrace) {
        finalLines.push(buildCTraceCall(i + 1, tracker));
      }
      finalLines.push(line);

      if (mainBraceCount === 0 && trimmed.includes('}')) {
        inMain = false;
        mainEndIndex = finalLines.length - 1;
      }

      updateBraceDepth(trimmed, tracker);
      if (!/\bmain\s*\(/.test(trimmed)) {
        scanCDeclarations(trimmed, tracker, isCpp);
      }
    } else {
      finalLines.push(line);
    }
  }

  if (mainEndIndex !== -1 && !finalLines.some((l) => l.includes('__finish_trace();'))) {
    const targetLine = finalLines[mainEndIndex];
    if (targetLine.includes('int main') && targetLine.includes('}')) {
      const lastBraceIdx = targetLine.lastIndexOf('}');
      finalLines[mainEndIndex] = targetLine.slice(0, lastBraceIdx) + ' __finish_trace(); }';
    } else {
      finalLines.splice(mainEndIndex, 0, '  __finish_trace();');
    }
  }

  return finalLines.join('\n');
}

function instrumentCpp(userCode) {
  return instrumentC(userCode, true);
}

// ─── MAIN: Instrument + Execute + Parse ─────────────────────────────────────
async function traceCode(code, language, stdin) {
  const langConfig = LANG_MAP[language];
  if (!langConfig) throw new Error(`Unsupported language: ${language}`);

  // Step 1: Instrument code
  let instrumentedCode;
  switch (language) {
    case 'python': instrumentedCode = instrumentPython(code); break;
    case 'javascript': instrumentedCode = instrumentJavaScript(code); break;
    case 'java': instrumentedCode = instrumentJava(code); break;
    case 'c': instrumentedCode = instrumentC(code); break;
    case 'cpp': instrumentedCode = instrumentCpp(code); break;
    default: throw new Error(`No tracer for ${language}`);
  }

  // Step 2: Send to Judge0 (self-hosted, unlimited — no token limits)
  let response;
  try {
    response = await axios.post(JUDGE0_URL, {
      source_code: instrumentedCode,
      language_id: LANG_MAP[language],
      stdin: stdin || '',
    }, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000,
    });
  } catch (connErr) {
    if (connErr.code === 'ECONNREFUSED') {
      throw new Error('Judge0 is not running. Open a terminal in the judge0 folder and run: docker-compose up -d');
    }
    throw connErr;
  }

  // Judge0 returns stdout, stderr, and compile_output separately
  const stdout = response.data.stdout || '';
  const stderr = response.data.stderr || '';
  const compileOutput = response.data.compile_output || '';

  // Real program output sits BEFORE the trace markers. C++ output isn't
  // intercepted by the injector, so this total is used only for the final step.
  const markerIdx = stdout.indexOf(TRACE_START);
  const programStdout = (markerIdx === -1 ? stdout : stdout.slice(0, markerIdx)).trim();

  // Combine stdout + stderr for trace extraction (trace output might land in either stream)
  const fullOutput = stdout + '\n' + stderr;

  // Step 3: Extract trace JSON from output
  const traceStartIdx = fullOutput.indexOf(TRACE_START);
  const traceEndIdx = fullOutput.indexOf(TRACE_END);

  if (traceStartIdx === -1 || traceEndIdx === -1) {
    // No trace markers — execution failed due to syntax/compile/runtime error
    const rawError = compileOutput || stderr || stdout || (response.data.status ? response.data.status.description : '') || response.data.message || '';
    throw new Error(
      rawError ? rawError.trim() : 'Tracing failed — code has a syntax, compilation, or runtime error.'
    );
  }

  const traceJson = fullOutput.substring(traceStartIdx + TRACE_START.length, traceEndIdx).trim();

  let steps;
  try {
    steps = JSON.parse(traceJson);
  } catch (e) {
    throw new Error('Failed to parse trace output: ' + e.message);
  }

  if (!Array.isArray(steps) || steps.length === 0) {
    throw new Error('No execution steps were captured');
  }

  // Step 4: Post-process steps for the frontend
  const processedSteps = steps.map((s, i) => {
    // Build the "frames" structure (like Python Tutor)
    const frames = [];

    // If we're in a function (not global), create a function frame
    if (s.func && s.func !== '__global__' && s.func !== '<module>') {
      frames.push({
        name: s.func,
        locals: s.locals || {},
      });
    }

    // Separate globals from locals for Python
    // For Python, locals in __global__ ARE the globals
    let globals = {};
    let locals = s.locals || {};

    if (language === 'python' && s.func === '__global__') {
      globals = { ...locals };
      locals = {};
    }

    // Java/C/C++ injectors render arrays as JSON-ish strings like "[5, 3, 9, 1]".
    // Convert those back into real arrays so the visualizer can render them.
    if (language === 'java' || language === 'c' || language === 'cpp') {
      const convertArrays = (obj) => {
        for (const [key, val] of Object.entries(obj)) {
          if (typeof val === 'string') {
            const t = val.trim();
            if (t.startsWith('[') && t.endsWith(']')) {
              try {
                const parsed = JSON.parse(t);
                if (Array.isArray(parsed)) obj[key] = parsed;
              } catch (_) {}
            }
          }
        }
      };
      convertArrays(globals);
      convertArrays(locals);
    }

    // Java and C traces now capture real per-step stdout (cumulative), so no
    // fallback is needed. C++ output (cout/printf) isn't intercepted, so the
    // program's total output is attached only to the final step.
    let stdout;
    if (language === 'cpp') {
      const isLast = i === steps.length - 1;
      stdout = s.stdout || (isLast ? programStdout : '');
    } else {
      stdout = s.stdout || '';
    }

    // Extract arrays/lists from variables for visual rendering
    const objects = [];
    const allVars = { ...globals, ...locals };
    for (const [key, val] of Object.entries(allVars)) {
      if (Array.isArray(val)) {
        objects.push({ name: key, values: val, type: 'list' });
      }
    }

    return {
      step: s.step,
      line: s.line,
      event: s.event || 'line',
      func: s.func || '__global__',
      globals: globals,
      locals: locals,
      objects: objects,
      stdout: stdout,
      returnValue: s.returnValue,
      error: s.error,
    };
  });

  return { steps: processedSteps };
}

module.exports = { traceCode, instrumentPython, instrumentJavaScript, instrumentJava, instrumentC, instrumentCpp };
