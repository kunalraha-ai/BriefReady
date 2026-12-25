const productCatalog = document.querySelector('.product-catalog');
const bakes = [...productCatalog.querySelectorAll('[data-kind]')];
const filters = document.querySelector('.filters');
const count = document.querySelector('.count');

function showBakes(kind) {
  const visible = bakes.filter(bake => kind === 'all' || bake.dataset.kind === kind);
  for (const bake of bakes) bake.hidden = !visible.includes(bake);
  for (const button of filters.querySelectorAll('[data-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === kind));
  }
  count.textContent = `${visible.length} ${visible.length === 1 ? 'bake' : 'bakes'} on the counter`;
}

filters.addEventListener('click', event => {
  const button = event.target.closest('button[data-filter]');
  if (button && filters.contains(button)) showBakes(button.dataset.filter);
});
filters.hidden = false;
count.hidden = false;
showBakes('all');
