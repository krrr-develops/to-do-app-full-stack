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
const User = require('./models/User');
const Todo = require('./models/Todo');

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret123',
    resave: false,
    saveUninitialized: true,
    store: MongoStore.create({ mongoUrl: process.env.MONGO_URI })
}));

// Connect DB
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
.then(() => console.log('MongoDB connected'))
.catch(err => console.log(err));

// Middleware to check login
function isAuth(req, res, next) {
    if (!req.session.userId) return res.status(401).json({ message: 'Unauthorized' });
    next();
}

// ================= Routes =================

// Serve HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public', 'register.html')));

// Register
app.post('/register', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = new User({ username, password });
        await user.save();
        req.session.userId = user._id;
        res.json({ success: true });
    } catch (err) {
        res.json({ success: false, message: err.message });
    }
});

// Login
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.json({ success: false, message: 'User not found' });

    const match = await user.comparePassword(password);
    if (!match) return res.json({ success: false, message: 'Incorrect password' });

    req.session.userId = user._id;
    res.json({ success: true });
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Todos API
app.get('/todos', isAuth, async (req, res) => {
    const todos = await Todo.find({ user: req.session.userId });
    res.json(todos);
});

app.post('/todos', isAuth, async (req, res) => {
    const todo = new Todo({ title: req.body.title, user: req.session.userId });
    await todo.save();
    res.json(todo);
});

app.post('/todos/delete/:id', isAuth, async (req, res) => {
    await Todo.findByIdAndDelete(req.params.id);
    res.json({ success: true });
});

app.post('/todos/toggle/:id', isAuth, async (req, res) => {
    const todo = await Todo.findById(req.params.id);
    todo.completed = !todo.completed;
    await todo.save();
    res.json({ success: true });
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
np