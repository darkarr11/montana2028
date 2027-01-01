// Send bookmarks to sections that moved off the original homepage.
(function () {
  var destinations = {
    '#budget': 'paying-down-debt.html',
    '#budget-title': 'paying-down-debt.html',
    '#flux-tax': 'flux-tax.html',
    '#flux-title': 'flux-tax.html',
    '#judicial-overhaul': 'law-and-order.html',
    '#judicial-title': 'law-and-order.html',
    '#cost-of-living': 'cost-of-living.html',
    '#paying-for-montana': 'paying-for-montana.html',
    '#law-and-order': 'law-and-order.html',
    '#property-tax': 'property-tax.html',
    '#cost': 'cost-of-living.html',
    '#funding': 'paying-for-montana.html'
  };
  function followOldLink() {
    var page = destinations[location.hash];
    if (page) location.replace(page);
  }
  window.addEventListener('hashchange', followOldLink);
  followOldLink();
}());
