function containsTerm(rawString, searchTerm) {
    // Return early for invalid inputs
    if (!rawString || typeof rawString !== 'string' || !searchTerm || typeof searchTerm !== 'string') {
      return false;
    }
  
    // 1. Parse the string into a clean array of all terms (lowercase)
    const allTerms = rawString
      .split(/\s*\([a-z0-9]+\)\s*/) // Split by markers like (a), (b), etc.
      .filter(Boolean) // Remove any empty strings
      .map(s => s.trim().toLowerCase()); // Clean and standardize each term
  
    // 2. Clean the search term and check if the array includes it
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    return allTerms.includes(normalizedSearchTerm);
}


const input1 = '(a) akālapalitaḥ (b) iḷanarai (c) shayb';
console.log(containsTerm(input1, 'iḷanarai'));


// const input2 = '(c) iltihāb al-shu‘ab ḥādd'
// console.log(extractFirstTerm(input2))
