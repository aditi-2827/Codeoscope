// backend/routes/visualize.js
// Step-by-step code visualization using CUSTOM tracing engine (no AI)
//
// Python  → sys.settrace()
// JS     → regex-injected trace calls
// Java/C → regex-injected print trace
//
// All execution happens via Judge0 API.
const express = require('express');
const router = express.Router();
const { traceCode } = require('../engines/traceEngine');

const sourceRequest = require('../lib/sourceRequest');

router.post('/', sourceRequest, async (req, res) => {
  try {
    const { code, language } = req.body;

    console.log(`[visualize] Tracing ${language} code (${code.length} chars) via custom engine`);

    const result = await traceCode(code, language, req.body.stdin || '');

    console.log(`[visualize] Captured ${result.steps.length} steps`);

    return res.json(result);
  } catch (err) {
    console.error('[visualize] Error:', err.message);

    if (err.code === 'ECONNREFUSED') {
      return res.status(503).json({ error: 'Judge0 is unavailable. Please try again later.' });
    }

    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return res.status(504).json({ error: 'Execution timed out (30s). Try simpler code.' });
    }

    return res.status(500).json({
      error: err.message || 'Visualization failed',
    });
  }
});

module.exports = router;
