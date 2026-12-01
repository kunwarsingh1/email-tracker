const mongoose = require('mongoose');

// A reply received from a recipient. `parent_id` is the message that was answered;
// `thread_id` is the follow-up after which the reply came (null = reply to the first email).
const replySchema = new mongoose.Schema({
  parent_id: { type: String, required: true, index: true },
  thread_id: { type: String, default: null, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  message: { type: String, required: true },
}, { timestamps: true });

module.exports = mongoose.model('Reply', replySchema);
