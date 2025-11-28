const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = 3000;

// Models
const User = require('./models/Users');
const Todo = require('./models/Todo');

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));   // serve JS/CSS files
app.set('view engine', 'ejs');

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
.then(() => console.log('MongoDB connected'))
.catch(err => console.log(err));

// Session middleware
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    store: MongoStore.create({ mongoUrl: process.env.MONGO_URI })
}));

// Auth check middleware
function isAuth(req, res, next) {
    if (!req.session.userId) return res.redirect('/login');
    next();
}

// ================= Routes =================

// Home redirect
app.get('/', (req, res) => res.redirect('/todos'));

// Register
app.get('/register', (req, res) => res.render('register'));
app.post('/register', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = new User({ username, password });
        await user.save();
        req.session.userId = user._id;
        res.redirect('/todos');
    } catch (err) {
        res.send(err.message);
    }
});

// Login
app.get('/login', (req, res) => res.render('login'));
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.send('User not found');

    const match = await user.comparePassword(password);
    if (!match) return res.send('Incorrect password');

    req.session.userId = user._id;
    res.redirect('/todos');
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// Todos page
app.get('/todos', isAuth, async (req, res) => {
    const todos = await Todo.find({ user: req.session.userId });
    res.render('todos', { todos });
});

// Fetch todos as JSON (for AJAX)
app.get('/todos/json', isAuth, async (req, res) => {
    const todos = await Todo.find({ user: req.session.userId });
    res.json(todos);
});

// Add todo
app.post('/todos', isAuth, async (req, res) => {
    const todo = new Todo({ title: req.body.title, user: req.session.userId });
    await todo.save();
    res.json({ success: true });
});

// Delete todo
app.post('/todos/delete/:id', isAuth, async (req, res) => {
    await Todo.findByIdAndDelete(req.params.id);
    res.json({ success: true });
});

// Toggle completed
app.post('/todos/toggle/:id', isAuth, async (req, res) => {
    const todo = await Todo.findById(req.params.id);
    todo.completed = !todo.completed;
    await todo.save();
    res.json({ success: true });
});

// Start server
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
