const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const DB_FILE = path.join(__dirname, 'db.json');

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const init = { users: [], plots: [], payments: [], challans: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(init, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE));
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

/* ================= SEED DATA ================= */
app.post('/api/seed', (req, res) => {
  const db = {
    users: [
      { id: 'u1', name: 'Ali Khan', cnic: '12345-6789012-3' }
    ],
    plots: [
      { id: 'p5', size: '5 Marla', price: 2000000, downpayment_pct: 0.2, balloon_pct: 0.1, months: 36 },
      { id: 'p10', size: '10 Marla', price: 3500000, downpayment_pct: 0.2, balloon_pct: 0.1, months: 36 }
    ],
    payments: [],
    challans: []
  };
  writeDB(db);
  res.json({ success: true });
});

/* ================= GET PLOTS ================= */
app.get('/api/plots', (req, res) => {
  const db = readDB();
  res.json(db.plots);
});

/* ================= BOOK PLOT ================= */
app.post('/api/book', (req, res) => {
  const { userId, plotId } = req.body;
  const db = readDB();

  const user = db.users.find(u => u.id === userId);
  const plot = db.plots.find(p => p.id === plotId);

  if (!user || !plot) {
    return res.status(400).json({ error: 'Invalid user or plot' });
  }

  const downpayment = Math.round(plot.price * plot.downpayment_pct);
  const balloon = Math.round(plot.price * plot.balloon_pct);
  const monthly = Math.round((plot.price - downpayment - balloon) / plot.months);

  user.booking = {
    id: uuidv4(),
    plotId,
    price: plot.price,
    downpayment,
    balloon,
    monthly,
    months: plot.months
  };

  writeDB(db);
  res.json(user.booking);
});

/* ================= SUMMARY ================= */
app.get('/api/users/:id/summary', (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);

  if (!user || !user.booking) {
    return res.status(404).json({ error: 'No booking found' });
  }

  const payments = db.payments.filter(p => p.userId === user.id);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const due = user.booking.price - paid;

  res.json({ booking: user.booking, payments, paid, due });
});

/* ================= CHALLAN ================= */
app.post('/api/challan', (req, res) => {
  const { userId, type, amount } = req.body;
  const db = readDB();

  const challan = {
    id: uuidv4(),
    userId,
    type,
    amount,
    status: 'generated'
  };

  db.challans.push(challan);
  writeDB(db);

  res.json(challan);
});

/* ================= PAY ================= */
app.post('/api/pay', (req, res) => {
  const { challanId } = req.body;
  const db = readDB();

  const challan = db.challans.find(c => c.id === challanId);
  if (!challan) return res.status(404).json({ error: 'Challan not found' });

  challan.status = 'paid';
  db.payments.push({
    id: uuidv4(),
    userId: challan.userId,
    amount: challan.amount
  });

  writeDB(db);
  res.json({ success: true });
});

/* ================= START SERVER ================= */
app.listen(4000, () => {
  console.log('✅ Backend running on http://localhost:4000');
});
