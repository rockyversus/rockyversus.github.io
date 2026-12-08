/* These display-only slots have no item data and never enter a rider's shared link. */
(() => {
  const groups = [
    {label: 'Голова и шея', slots: [
      {id: 'headset', label: 'Гарнитура в шлеме', path: 'M4 13v-2a8 8 0 0 1 16 0v5a3 3 0 0 1-3 3h-3 M4 11h3v7H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2z M20 11h-3v7h2a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2z'},
      {id: 'buff', label: 'Бафф', path: 'M6 4q6 2 12 0l-1 6 2 8q-5 0-8 3l-6-4 2-8z M7 9q5 3 10 0 M7 13l6 2'}
    ]},
    {label: 'Под курткой', slots: [
      {id: 'base-layer', label: 'Термобельё', path: 'M8 3l4 2 4-2 3 3 3 11-3 1-3-7v10H8V11l-3 7-3-1L5 6z M9 7l3 2 3-2 M9 17h6'},
      {id: 'jacket-liner', label: 'Подстёжка в куртку', path: 'M8 3l4 2 4-2 2 1-1 5 3 3-1 9H5l-1-9 3-3-1-5z M12 5v16 M7 12l3 1 M14 13l3-1 M7 16l3 1 M14 17l3-1'}
    ]},
    {label: 'Под перчатками', slots: [
      {id: 'glove-liners', label: 'Подперчаточники', path: 'M7 13 4 9q-2-1-2 1l4 8 4 3h6l4-6 2-7q0-2-2-1l-2 4 1-7q0-2-2-1l-2 7V3q-1-2-2 0l-1 7-1-7q-2-2-2 1v7L7 6q-2-2-2 0z'}
    ]}
  ];
  const panel = document.getElementById('gear-layers');
  if (!panel) return;
  const list = panel.querySelector('.layer-groups');
  const svgNS = 'http://www.w3.org/2000/svg';
  for (const group of groups) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = group.label;
    fieldset.append(legend);
    for (const slot of group.slots) {
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = true;
      button.dataset.reserve = slot.id;
      const icon = document.createElementNS(svgNS, 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', slot.path);
      icon.append(path);
      button.append(icon, document.createTextNode(slot.label));
      fieldset.append(button);
    }
    list.append(fieldset);
  }
  panel.open = window.matchMedia('(min-width: 56rem)').matches;
  panel.hidden = false;
})();
