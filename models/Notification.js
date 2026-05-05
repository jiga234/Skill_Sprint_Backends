const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    message: {
        type: String,
        required: true
    },
    type: {
        type: String, // 'application', 'status_update', 'new_task'
        required: true
    },
    read: {
        type: Boolean,
        default: false
    },
    link: {
        type: String
    }
}, { timestamps: true });

module.exports = mongoose.model('Notification', NotificationSchema);
