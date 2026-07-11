const express = require('express');
const mongoose = require('mongoose');
const http=require('http');
const cors = require('cors');
require('dotenv').config();

const Document = require('./models/Document');
const initializeWebSocketServer=require('./websocket');

const app = express();

app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('[Database] Critical Error: MONGODB_URI is not defined in .env file');
  process.exit(1);
}

mongoose.connect(MONGODB_URI)
  .then(() => console.log('[Database] MongoDB Atlas cloud connection established successfully.'))
  .catch(err => console.error('[Database] Connection failure to MongoDB Atlas:', err));

app.get('/',(req,res) => {
    res.send("Backend is running")
});

app.post('/api/documents', async (req, res) => {
  try {
    const newDoc = new Document();
    await newDoc.save();
    res.status(201).json(newDoc);
  } catch (error) {
    res.status(500).json({ message: 'Error initializing document workspace', error: error.message });
  }
});

app.get('/api/documents/:id', async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Document workspace not found' });
    }
    res.json(doc);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving document structural state', error: error.message });
  }
});

app.put('/api/documents/:id', async (req, res) => {
  try {
    const { title, content } = req.body;
    const updatedDoc = await Document.findByIdAndUpdate(
      req.params.id,
      { title, content },
      { new: true }
    );
    res.json(updatedDoc);
  } catch (error) {
    res.status(500).json({ message: 'Error updating document layout persistence', error: error.message });
  }
});

const server=http.createServer(app);
initializeWebSocketServer(server);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`[Nexus Core] Multi-channel execution server live on port ${PORT}`);
});