export const radixSort = async (array, callback, speed = 1) => {
  const arr = [...array];
  const n = arr.length;
  let step = 0;

  if (n <= 1) {
    step++;
    if (callback) {
      await callback([...arr], -1, -1, -1, step, false);
    }
    return arr;
  }

  const minVal = Math.min(...arr);
  const shift = minVal < 0 ? -minVal : 0;
  const work = shift > 0 ? arr.map(v => v + shift) : [...arr];
  const max = Math.max(...work);

  const countSortForRadix = async (exp) => {
    const output = new Array(n).fill(0);
    const count = new Array(10).fill(0);

    for (let i = 0; i < n; i++) {
      const digit = Math.floor(work[i] / exp) % 10;
      count[digit]++;
      step++;
      if (callback) {
        const display = shift > 0 ? work.map(v => v - shift) : [...work];
        await callback(display, i, -1, -1, step, false);
      }
    }

    for (let i = 1; i < 10; i++) {
      count[i] += count[i - 1];
    }

    for (let i = n - 1; i >= 0; i--) {
      const digit = Math.floor(work[i] / exp) % 10;
      const outIdx = count[digit] - 1;
      output[outIdx] = work[i];
      count[digit]--;
      step++;
      if (callback) {
        const display = shift > 0 ? output.map(v => v - shift) : [...output];
        await callback(display, outIdx, -1, -1, step, true);
      }
      if (speed > 0) {
        await new Promise(resolve => setTimeout(resolve, 500 / speed));
      }
    }

    for (let i = 0; i < n; i++) {
      work[i] = output[i];
      arr[i] = shift > 0 ? work[i] - shift : work[i];
    }
  };

  for (let exp = 1; Math.floor(max / exp) > 0; exp *= 10) {
    await countSortForRadix(exp);
  }

  step++;
  if (callback) {
    await callback([...arr], -1, -1, -1, step, false);
  }
  return arr;
};

export const radixSortPseudocode = `function radixSort(arr):
  maxVal = max(arr)
  exp = 1
  while maxVal / exp > 0:
    countingSortByDigit(arr, exp)
    exp *= 10
  return arr`;

export const radixSortComplexity = {
  time: 'O(d · (n + b))',
  space: 'O(n + b)',
  bestCase: 'O(d · (n + b))',
  averageCase: 'O(d · (n + b))',
  worstCase: 'O(d · (n + b))'
};
