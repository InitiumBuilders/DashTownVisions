/* Dash.Town: the page for an address that is not part of the town. It shows the lot with no streets on it. */
(function () {
  'use strict';
  var DD = window.DavaDark, DT = window.DashTown;
  if (DD) DD.init();
  var lot = DT && DT.mount(document.getElementById('lostCv'), { scene: 'lot', reduce: !!(DD && DD.reduce) });
  if (!lot) document.getElementById('lostView').classList.add('no-gl');
})();
