/* MUL2 capability showcase and tutorials - bibliographic references.

   SC.REFS[key] = citation (HTML); SC.refNumbers(keys) numbers the keys of a
   table in order of appearance; SC.refList(numbering) is the list printed
   under the table. Used by the results of the tutorials and by the pages
   of the introduction that compare MUL2 with a published solution. */
'use strict';

(function (SC) {
  const h = SC.h;
  SC.REFS = {
    timgere: 'S. P. Timoshenko, J. M. Gere, <i>Mechanics of Materials</i>, Van Nostrand Reinhold, New York, 1972.',
    timoshenko1921: 'S. P. Timoshenko, “On the correction for shear of the differential equation for transverse vibrations of prismatic bars”, <i>Philosophical Magazine</i> 41(245), 744–746, 1921.',
    blevins: 'R. D. Blevins, <i>Formulas for Natural Frequency and Mode Shape</i>, Van Nostrand Reinhold, New York, 1979.',
    stability: 'S. P. Timoshenko, J. M. Gere, <i>Theory of Elastic Stability</i>, 2nd ed., McGraw-Hill, New York, 1961.',
    clough: 'R. W. Clough, J. Penzien, <i>Dynamics of Structures</i>, 2nd ed., McGraw-Hill, New York, 1993.',
    bisshopp: 'K. E. Bisshopp, D. C. Drucker, “Large deflection of cantilever beams”, <i>Quarterly of Applied Mathematics</i> 3(3), 272–275, 1945.',
    bathe1979: 'K. J. Bathe, S. Bolourchi, “Large displacement analysis of three-dimensional beam structures”, <i>International Journal for Numerical Methods in Engineering</i> 14(7), 961–986, 1979.',
    simo1986: 'J. C. Simo, L. Vu-Quoc, “A three-dimensional finite-strain rod model. Part II: Computational aspects”, <i>Computer Methods in Applied Mechanics and Engineering</i> 58(1), 79–116, 1986.',
    reddy: 'J. N. Reddy, <i>Mechanics of Laminated Composite Plates and Shells: Theory and Analysis</i>, 2nd ed., CRC Press, Boca Raton, 2004.',
    carslaw: 'H. S. Carslaw, J. C. Jaeger, <i>Conduction of Heat in Solids</i>, 2nd ed., Oxford University Press, 1959.',
    boley: 'B. A. Boley, J. H. Weiner, <i>Theory of Thermal Stresses</i>, Wiley, New York, 1960.',
    ieee176: '<i>IEEE Standard on Piezoelectricity</i>, ANSI/IEEE Std 176-1987, IEEE, New York, 1988.',
    meyer2004: 'H.-R. Meyer-Piening, “Application of the elasticity solution to linear sandwich beam, plate and shell analyses”, <i>Journal of Sandwich Structures and Materials</i> 6(4), 295–312, 2004.',
    zappino2018: 'E. Zappino, E. Carrera, “Multidimensional model for the stress analysis of reinforced shell structures”, <i>AIAA Journal</i> 56(4), 1647–1661, 2018.',
    pagano1970: 'N. J. Pagano, “Exact solutions for rectangular bidirectional composites and sandwich plates”, <i>Journal of Composite Materials</i> 4(1), 20–34, 1970.',
    macneal1985: 'R. H. MacNeal, R. L. Harder, “A proposed standard set of problems to test finite element accuracy”, <i>Finite Elements in Analysis and Design</i> 1(1), 3–20, 1985.',
  };

  /** keys: a key, an array of keys or null per row -> { order: [keys], n: key -> number } */
  SC.refNumbers = function (perRow) {
    const order = [];
    perRow.forEach((r) => [].concat(r || []).forEach((k) => { if (SC.REFS[k] && !order.includes(k)) order.push(k); }));
    return { order, n: (k) => order.indexOf(k) + 1 };
  };
  /** the marks [1, 2] of a row */
  SC.refMark = function (num, keys) {
    const ks = [].concat(keys || []).filter((k) => SC.REFS[k]);
    return ks.length ? h('sup.ref', '[' + ks.map((k) => num.n(k)).join(', ') + ']') : null;
  };
  /** the list printed under a table */
  SC.refList = function (num) {
    if (!num.order.length) return h('span');
    return h('div.refs', h('h4', 'References'), h('ol', num.order.map((k) => h('li', { html: SC.REFS[k] }))));
  };
})(window.SC);
