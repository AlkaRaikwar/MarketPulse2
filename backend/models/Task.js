const mongoose = require('mongoose');
const { TASK_STATUS } = require('../config/constants');

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Task title is required'], trim: true, maxlength: 150 },
    description: { type: String, trim: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: [true, 'Assignee is required'] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    lead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    dueDate: { type: Date, required: [true, 'Due date is required'] },
    status: { type: String, enum: TASK_STATUS, default: 'Pending' },
    completedAt: { type: Date, default: null },
    reminderSent: { type: Boolean, default: false },
    autoFollowUp: { type: Boolean, default: false }, // created from a lead follow-up date
  },
  { timestamps: true }
);

taskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
taskSchema.index({ lead: 1 });

module.exports = mongoose.model('Task', taskSchema);
