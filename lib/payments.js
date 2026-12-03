const paidExpression = {
  $gte: [
    { $ifNull: ['$paid', 0] },
    { $ifNull: ['$total_amount', 0] },
  ],
};

export function paymentMatch(payment) {
  if (payment === 'paid') return { $expr: paidExpression };
  if (payment === 'due') {
    return {
      $expr: {
        $lt: [
          { $ifNull: ['$paid', 0] },
          { $ifNull: ['$total_amount', 0] },
        ],
      },
    };
  }
  return null;
}

export function paymentBucketExpression() {
  return { $cond: [paidExpression, 'paid', 'due'] };
}
