// Normalize the shared editor payload before calling a tracer or analyzer.
const supported = ['python', 'javascript', 'java', 'c'];

function sourceRequest(req, res, next) {
  const { code, language, stdin } = req.body ?? {};
  if (typeof code !== 'string' || !code.trim() ||
      typeof language !== 'string' || !language.trim()) {
    return res.status(400).json({ error: 'Provide non-empty code and language strings.' });
  }
  if (code.length > 10000) {
    return res.status(413).json({ error: 'Code too large. Maximum 10,000 characters allowed.' });
  }
  if (stdin != null && typeof stdin !== 'string') {
    return res.status(400).json({ error: 'Standard input must be a string.' });
  }
  const normalized = language.trim().toLowerCase();
  if (!supported.includes(normalized)) {
    return res.status(400).json({ error: 'Supported languages: ' + supported.join(', ') });
  }
  req.body.language = normalized;
  next();
}

module.exports = sourceRequest;
