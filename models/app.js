require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const User = require('./models/User');
const Todo = require('./models/Todo');

const app = express();

// Connect to MongoDB
mongoose.connect("mongodb+srv://krrrcodes:neha0710@cluster0.vgi1h3o.mongodb.net/tododb?retryWrites=true&w=majority", {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(cookieParser());
app.use(session({
    secret: 'secret123',
    resave: false,
    saveUninitialized: true
}));

app.set('view engine', 'ejs');

// Routes
app.get('/', (req, res) => res.redirect('/login'));

// Register
app.get('/register', (req, res) => res.render('register'));
app.post('/register', async (req, res) => {
    const { username, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword });
    await user.save();
    res.redirect('/login');
});

// Login
app.get('/login', (req, res) => res.render('login'));
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (!user) return res.send('User not found');
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.send('Incorrect password');
    req.session.userId = user._id;
    res.redirect('/todos');
});

// Todos
app.get('/todos', async (req, res) => {
    if (!req.session.userId) return res.redirect('/login');
    const todos = await Todo.find({ userId: req.session.userId });
    res.render('todos', { todos });
});

// Add Todo (AJAX)
app.post('/todos', async (req, res) => {
    if (!req.session.userId) return res.status(401).send('Unauthorized');
    const todo = new Todo({ userId: req.session.userId, task: req.body.task });
    await todo.save();
    res.json(todo);
});

// Delete Todo (AJAX)
app.post('/todos/delete', async (req, res) => {
    await Todo.findByIdAndDelete(req.body.id);
    res.send('Deleted');
});

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.listen(3000, () => console.log('Server started on http://localhost:3000'));
