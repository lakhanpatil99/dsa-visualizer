export const quickSort = async (array, callback, speed = 1) => {
  const arr = [...array];
  const state = { step: 0 };
  await quickSortHelper(arr, 0, arr.length - 1, callback, speed, state);
  // Final callback to clear highlighting
  state.step++;
  if (callback) await callback([...arr], -1, -1, -1, state.step, false);
  return arr;
};

const quickSortHelper = async (arr, low, high, callback, speed, state) => {
  if (low < high) {
    const pi = await partition(arr, low, high, callback, speed, state);
    await quickSortHelper(arr, low, pi - 1, callback, speed, state);
    await quickSortHelper(arr, pi + 1, high, callback, speed, state);
  }
};

const partition = async (arr, low, high, callback, speed, state) => {
  const pivot = arr[high];
  state.step++;
  if (callback) await callback([...arr], -1, -1, high, state.step, false);
  
  let i = low - 1;
  
  for (let j = low; j < high; j++) {
    state.step++;
    if (callback) await callback([...arr], j, high, high, state.step, false);
    
    if (arr[j] < pivot) {
      i++;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      state.step++;
      if (callback) await callback([...arr], i, j, high, state.step, true);
    }
    
    if (speed > 0) {
      await new Promise(resolve => setTimeout(resolve, 1000 / speed));
    }
  }
  
  [arr[i + 1], arr[high]] = [arr[high], arr[i + 1]];
  state.step++;
  if (callback) await callback([...arr], i + 1, high, i + 1, state.step, true);
  
  return i + 1;
};

export const quickSortPseudocode = `function quickSort(arr, low, high):
  if low < high:
    pi = partition(arr, low, high)
    quickSort(arr, low, pi - 1)
    quickSort(arr, pi + 1, high)

function partition(arr, low, high):
  pivot = arr[high]
  i = low - 1
  for j = low to high - 1:
    if arr[j] < pivot:
      i++
      swap(arr[i], arr[j])
  swap(arr[i + 1], arr[high])
  return i + 1`;

export const quickSortComplexity = {
  time: 'O(n log n)',
  space: 'O(log n)',
  bestCase: 'O(n log n)',
  averageCase: 'O(n log n)',
  worstCase: 'O(n²)'
};
