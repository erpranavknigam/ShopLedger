'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

test('checkout applies coupon before HSN GST and splits tax', function () {
  var items = [{ id: 1, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }];

  var totals = pricing.computeTotals(items, 'SAVE10');

  assert.equal(totals.subtotal, 1000);
  assert.equal(totals.discount, 100);
  assert.equal(totals.taxable, 900);
  assert.equal(totals.tax, 45);
  assert.equal(totals.cgst, 22.5);
  assert.equal(totals.sgst, 22.5);
  assert.equal(totals.total, 945);
});

test('invoice figures match the totals and GST recorded when the customer was billed', function () {
  var order = {
    id: 1,
    coupon: 'WELCOME',
    subtotal: 640,
    discount: 32,
    tax: 30.4,
    total: 638.4,
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 }]
  };

  var printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.subtotal, order.subtotal);
  assert.equal(printed.discount, order.discount);
  assert.equal(printed.tax, order.tax);
  assert.equal(printed.cgst, 15.2);
  assert.equal(printed.sgst, 15.2);
  assert.equal(printed.total, order.total);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.rows[0].lineTax, 30.4);
});

test('invoice uses checkout HSN GST and capped coupon discount', function () {
  var order = {
    id: 1,
    coupon: 'SAVE10',
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 3000, qty: 1 }]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 142.5);
  assert.equal(billed.total, 2992.5);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, 142.5);
  assert.equal(printed.cgst, 71.25);
  assert.equal(printed.sgst, 71.25);
  assert.equal(printed.discount, 150);
  assert.equal(printed.total, 2992.5);
});

test('invoice respects the checkout coupon minimum', function () {
  var order = {
    coupon: 'SAVE10',
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.equal(billed.discount, 0);
  assert.equal(billed.total, 105);
  assert.equal(printed.discount, 0);
  assert.equal(printed.tax, 5);
  assert.equal(printed.total, 105);
});

test('invoice uses the same fractional gstRate semantics as checkout', function () {
  var item = { name: 'Rice', hsn: '1006', price: 100, qty: 1, gstRate: 0.05 };
  var billed = pricing.computeTotals([item], '');
  var printed = invoice.computeInvoiceFigures({ items: [item] });

  assert.equal(billed.lines[0].gstPercent, 5);
  assert.equal(billed.tax, 5);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, 5);
});

test('invoice render warns when the stored billed total actually differs', function () {
  var html = invoice.render({
    id: 7,
    total: 104,
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
  });

  assert.match(html, /Accountant Reconciliation Notice/);
  assert.match(html, /Invoice computed total/);
});
