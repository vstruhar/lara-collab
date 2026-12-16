export const dateFilters = {
  all: 'All tasks',
  overdue: 'Overdue',
  today: 'Today',
  upcoming: 'Upcoming',
  undated: 'No date',
};

// Due dates are calendar days, even when Laravel serializes them at midnight UTC.
export function duePeriod(due, today) {
  if (!due) return 'undated';
  const day = due.slice(0, 10);
  if (day === today) return 'today';
  return day < today ? 'overdue' : 'upcoming';
}

export function filterAssignments(projects, search, filter, today) {
  const counts = { all: 0, overdue: 0, today: 0, upcoming: 0, undated: 0 };
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible = [];

  for (const project of projects) {
    const tasks = project.tasks.filter(task => {
      if (terms.length) {
        const text = [
          project.name,
          project.client_company?.name,
          '#' + task.number,
          task.name,
          task.task_group?.name,
          task.priority?.label,
          ...task.labels.map(label => label.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!terms.every(term => text.includes(term))) return false;
      }
      const period = duePeriod(task.due_on, today);
      counts.all++;
      counts[period]++;
      return filter === 'all' || period === filter;
    });
    if (tasks.length) visible.push({ ...project, tasks });
  }
  return { visible, counts };
}
