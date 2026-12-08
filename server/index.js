const path = require('path');
const express = require('express');
const { WORD_PAIRS } = require('./pairs');

const app = express();

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/pairs', (req, res) => {
  res.json(WORD_PAIRS);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Undercover game server running on http://0.0.0.0:${PORT}`);
});
