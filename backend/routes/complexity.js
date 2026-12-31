// backend/routes/complexity.js
// Analyses time & space complexity using a LOCAL static analysis engine.
// Zero external API calls — no API key needed.
const express = require('express');
const router = express.Router();
const { analyzeComplexity } = require('../engines/complexityEngine');

const sourceRequest = require('../lib/sourceRequest');

router.post('/', sourceRequest, async (req, res) => {
  try {
    const { code, language } = req.body;

    console.log(`[complexity] Analysing ${language} code (${code.length} chars) — local engine`);

    const result = analyzeComplexity(code, language);

    console.log(`[complexity] Result: Time ${result.timeComplexity}, Space ${result.spaceComplexity}`);

    return res.json(result);
  } catch (err) {
    console.error('[complexity] Engine error:', err);
    return res.status(500).json({
      error: 'Complexity analysis failed.',
      details: err.message,
    });
  }
});

module.exports = router;
