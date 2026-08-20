let tasks = [];
let editingId = null;
let pendingDeleteId = null;
let lastDeleted = null;
let toastTimer = null;

const taskList = document.getElementById('taskList');
const counterEl = document.getElementById('counter');
const overlay = document.getElementById('overlay');
const modalTitle = document.getElementById('modalTitle');
const titleInput = document.getElementById('taskTitleInput');
const descInput = document.getElementById('taskDescInput');
const dueInput = document.getElementById('taskDueInput');
const priorityInput = document.getElementById('taskPriorityInput');
const categoryInput = document.getElementById('taskCategoryInput');
const confirmOverlay = document.getElementById('confirmOverlay');
const searchInput = document.getElementById('searchInput');
const filterStatus = document.getElementById('filterStatus');
const filterCategory = document.getElementById('filterCategory');
const sortBy = document.getElementById('sortBy');
const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toastMsg');

function loadTasks() {
  const saved = localStorage.getItem('tasks');
  tasks = saved ? JSON.parse(saved) : [];
}

function saveTasks() {
  localStorage.setItem('tasks', JSON.stringify(tasks));
}

const darkToggle = document.getElementById('darkToggle');
darkToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  darkToggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
});

document.getElementById('addTaskBtn').addEventListener('click', () => openModal());
document.getElementById('cancelBtn').addEventListener('click', closeModal);
document.getElementById('saveBtn').addEventListener('click', saveTask);
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });

function openModal(task) {
  editingId = task ? task.id : null;
  modalTitle.textContent = task ? 'Edit Task' : 'Add Task';
  titleInput.value = task ? task.title : '';
  descInput.value = task ? task.desc : '';
  dueInput.value = task ? task.due : '';
  priorityInput.value = task ? task.priority : 'medium';
  categoryInput.value = task ? task.category : 'Work';
  overlay.classList.add('active');
  setTimeout(() => titleInput.focus(), 0);
}

function closeModal() {
  overlay.classList.remove('active');
  editingId = null;
}

document.addEventListener('keydown', (e) => {
  if (overlay.classList.contains('active')) {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter' && e.target !== descInput) saveTask();
  } else if (confirmOverlay.style.display === 'flex') {
    if (e.key === 'Escape') closeConfirm();
  }
});

function saveTask() {
  const title = titleInput.value.trim();
  if (!title) { titleInput.focus(); return; }

  const data = {
    title,
    desc: descInput.value.trim(),
    due: dueInput.value,
    priority: priorityInput.value,
    category: categoryInput.value
  };

  if (editingId !== null) {
    const t = tasks.find(t => t.id === editingId);
    Object.assign(t, data);
  } else {
    tasks.push({
      id: Date.now(),
      completed: false,
      createdAt: Date.now(),
      ...data
    });
  }
  saveTasks();
  closeModal();
  render();
}

function askDelete(id) {
  pendingDeleteId = id;
  confirmOverlay.style.display = 'flex';
}

function closeConfirm() {
  confirmOverlay.style.display = 'none';
  pendingDeleteId = null;
}

document.getElementById('confirmCancel').addEventListener('click', closeConfirm);
document.getElementById('confirmDelete').addEventListener('click', () => {
  const idx = tasks.findIndex(t => t.id === pendingDeleteId);
  if (idx > -1) {
    lastDeleted = { task: tasks[idx], index: idx };
    tasks.splice(idx, 1);
    saveTasks();
    render();
    showToast('Task deleted');
  }
  closeConfirm();
});

function showToast(message) {
  toastMsg.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 5000);
}

document.getElementById('toastUndo').addEventListener('click', () => {
  if (lastDeleted) {
    tasks.splice(lastDeleted.index, 0, lastDeleted.task);
    lastDeleted = null;
    saveTasks();
    render();
  }
  toast.classList.remove('show');
});

function toggleDone(id) {
  const t = tasks.find(t => t.id === id);
  t.completed = !t.completed;
  saveTasks();
  render();
}

searchInput.addEventListener('input', render);
filterStatus.addEventListener('change', render);
filterCategory.addEventListener('change', render);
sortBy.addEventListener('change', render);

function isOverdue(task) {
  if (!task.due || task.completed) return false;
  const today = new Date();
  today.setHours(0,0,0,0);
  return new Date(task.due) < today;
}

function getVisibleTasks() {
  const q = searchInput.value.trim().toLowerCase();
  const status = filterStatus.value;
  const cat = filterCategory.value;

  let result = tasks.filter(t => {
    const matchesSearch = !q || t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q);
    const matchesStatus = status === 'all' || (status === 'active' && !t.completed) || (status === 'completed' && t.completed);
    const matchesCategory = cat === 'all' || t.category === cat;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  const priorityRank = { high: 0, medium: 1, low: 2 };
  const sort = sortBy.value;
  result.sort((a, b) => {
    if (sort === 'due') return (a.due || '9999') < (b.due || '9999') ? -1 : 1;
    if (sort === 'priority') return priorityRank[a.priority] - priorityRank[b.priority];
    if (sort === 'alpha') return a.title.localeCompare(b.title);
    return b.createdAt - a.createdAt;
  });

  return result;
}

function render() {
  const visible = getVisibleTasks();
  const doneCount = tasks.filter(t => t.completed).length;
  counterEl.textContent = tasks.length ? `${doneCount} of ${tasks.length} done` : '';

  taskList.innerHTML = '';
  if (visible.length === 0) {
    taskList.innerHTML = `<p class="empty-state">${tasks.length ? 'No tasks match your filters.' : 'No tasks yet. Click "Add Task" to get started.'}</p>`;
    return;
  }

  visible.forEach(task => {
    const card = document.createElement('div');
    card.className = `task-card priority-${task.priority}` + (task.completed ? ' completed' : '');

    const overdue = isOverdue(task);
    const dueLabel = task.due ? formatDate(task.due) : '';

    card.innerHTML = `
      <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} />
      <div class="task-info">
        <p class="task-title"></p>
        <p class="task-desc"></p>
        <div class="task-meta">
          ${task.category ? `<span class="meta-tag">${task.category}</span>` : ''}
          <span class="meta-tag">${capitalize(task.priority)} priority</span>
          ${dueLabel ? `<span class="meta-tag ${overdue ? 'overdue' : ''}">${overdue ? 'Overdue: ' : 'Due: '}${dueLabel}</span>` : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="btn-edit">Edit</button>
        <button class="btn-delete">Delete</button>
      </div>
    `;
    card.querySelector('.task-title').textContent = task.title;
    card.querySelector('.task-desc').textContent = task.desc;
    card.querySelector('.task-checkbox').addEventListener('change', () => toggleDone(task.id));
    card.querySelector('.btn-edit').addEventListener('click', () => openModal(task));
    card.querySelector('.btn-delete').addEventListener('click', () => askDelete(task.id));
    taskList.appendChild(card);
  });
}

function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

loadTasks();
render();