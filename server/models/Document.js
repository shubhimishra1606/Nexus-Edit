const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema({
  title: {
    type: String,
    default: "Untitled Document",
    trim: true
  },
  content: {
    type: Array, 
    default: [{ type: 'paragraph', children: [{ text: 'Welcome to Nexus Edit. Start typing your thoughts here...' }] }]
  }
}, { 
  timestamps: true 
});

module.exports = mongoose.model('Document', DocumentSchema);