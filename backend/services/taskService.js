const Task = require('../models/Task');
const { notifyUser } = require('./notificationService');

// Flags unfinished tasks whose due date has passed as Overdue
const refreshOverdue = () =>
  Task.updateMany(
    { status: { $in: ['Pending', 'In Progress'] }, dueDate: { $lt: new Date() } },
    { $set: { status: 'Overdue' } }
  );

// Notifies assignees about tasks due within the next 24 hours (once per task)
const sendDueReminders = async () => {
  const soon = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const tasks = await Task.find({
    status: { $in: ['Pending', 'In Progress'] },
    reminderSent: false,
    dueDate: { $gte: new Date(), $lte: soon },
  });
  for (const t of tasks) {
    await notifyUser(t.assignedTo, {
      type: 'task_due',
      message: `Task "${t.title}" is due on ${t.dueDate.toLocaleString()}.`,
      link: '/tasks',
    });
    t.reminderSent = true;
    await t.save();
  }
};

const startScheduler = () => {
  const run = () => refreshOverdue().then(sendDueReminders).catch((e) => console.error('Task scheduler:', e.message));
  run();
  return setInterval(run, 60 * 1000);
};

module.exports = { refreshOverdue, sendDueReminders, startScheduler };
