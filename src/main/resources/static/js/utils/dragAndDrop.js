export function setupDragAndDrop(containerSelector, onMoveCardCallback) {
  let draggedCard = null;
  let sourceDay = null;

  function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.itinerary-card:not(.dragging)')];

    return draggableElements.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    }, { offset: Number.NEGATIVE_INFINITY }).element;
  }

  function handleDragStart(e) {
    draggedCard = this;
    const parentList = this.closest('.date-card-list');
    sourceDay = parentList ? Number(parentList.dataset.cardDay) : null;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.cardId);
  }

  function handleDragEnd() {
    if (!draggedCard) return;
    draggedCard.classList.remove('dragging');

    document.querySelectorAll(`${containerSelector} .date-card-list`).forEach(list => {
      list.classList.remove('drag-over');
    });

    const targetList = draggedCard.closest('.date-card-list');
    const targetDay = targetList ? Number(targetList.dataset.cardDay) : null;
    const cardId = Number(draggedCard.dataset.cardId);

    draggedCard = null;

    if (typeof onMoveCardCallback === 'function' && cardId && targetDay && targetDay !== sourceDay) {
      onMoveCardCallback(cardId, targetDay);
    }

    sourceDay = null;
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');

    if (!draggedCard) return;

    const emptyMsg = this.querySelector('.empty-date-msg');
    if (emptyMsg) {
      emptyMsg.style.display = 'none';
    }

    const afterElement = getDragAfterElement(this, e.clientY);
    if (!afterElement) {
      this.appendChild(draggedCard);
    } else {
      this.insertBefore(draggedCard, afterElement);
    }
  }

  function handleDragLeave(e) {
    if (!this.contains(e.relatedTarget)) {
      this.classList.remove('drag-over');
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    this.classList.remove('drag-over');
  }

  const cards = document.querySelectorAll(`${containerSelector} .itinerary-card`);
  cards.forEach(card => {
    card.setAttribute('draggable', 'true');
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);
  });

  const dropzones = document.querySelectorAll(`${containerSelector} .date-card-list`);
  dropzones.forEach(zone => {
    zone.addEventListener('dragover', handleDragOver);
    zone.addEventListener('dragleave', handleDragLeave);
    zone.addEventListener('drop', handleDrop);
  });
}
