// Initialize arrays to store items and friends
let items = []; // [{name: 'Item', price: 10.00, qty: 1}]
let friends = []; // ['John', 'Jane']
let total = 0;

// Exclusion keywords and patterns to skip non-item lines
const exclusionKeywords = [
  'total', 'subtotal', 'gst', 'approved', 'auth', 'ref', 'card', 'transaction', 'purchase', 'date', 'time', 'store', 'member', 'clerk', 'sale', 'customer copy', 'important', 'retain', 'tendered', 'change', 'amount due', 'mastercard', 'visa', 'entry', 'response', 'order', 'username', 'tv', 'ff/dt', 'aid', 'tvr', 'type', 'account', 'balance', 'points', 'redeem', 'starting', 'earned', 'current', 'digital', 'regular', 'optimum', 'recycling', 'deposit', 'item count', 'save', 'bonus', 'aug', 'rendered', 'mastercard', 'visa', 'taxable', 'tender', 'copy', 'thank', 'scan', 'code', 'id', 'number', 'amount', 'due', 'tax', 'gst', 'hst', 'pst', 'fee', 'charge', 'paid', 'cash', 'credit', 'debit', 'void', 'return', 'refund'
];

// Process Bill Button
document.getElementById('processBtn').addEventListener('click', async () => {
    const file = document.getElementById('billUpload').files[0];
    if (!file) return alert('Upload an image first!');
    
    // Use Tesseract.js to extract text from the image
    const { data: { text } } = await Tesseract.recognize(file, 'eng', {
        logger: m => console.log(m)
    });
    
    // Parse text to extract items and total
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    items = [];
    let receiptTotal = 0;
    let hasItems = false;
    lines.forEach(line => {
        const lowerLine = line.toLowerCase().trim();
        if (exclusionKeywords.some(keyword => lowerLine.includes(keyword))) {
            // Detect tax
            const taxMatch = lowerLine.match(/(gst|hst|pst|tax)\s*[:\s]*\$?(\d+\.\d{2})/i);
            if (taxMatch) {
                const tax = parseFloat(taxMatch[2]) || 0;
                if (tax > 0 && tax < 50) items.push({ name: 'Tax', price: tax, qty: 1 });
            }
            // Detect total
            const totalMatch = lowerLine.match(/(total|amount due)\s*[:\s]*\$?(\d+\.\d{2})/i);
            if (totalMatch) {
                const potentialTotal = parseFloat(totalMatch[2]);
                if (potentialTotal > 5 && potentialTotal < 1000) receiptTotal = potentialTotal;
            }
            return;
        }

        // Item parsing with multiple patterns
        let match, name = '', price = 0, qty = 1;

        // Pattern 1: Nested Qty X Description: $Price (e.g., 1 X 2 X)
        match = line.match(/(\d{1,2})\s*X\s*(\d{1,2})\s*X\s*([^:]+?)\s*:\s*\$?(\d+\.\d{2})/i);
        if (match) {
            qty = Math.min(parseInt(match[1]) * parseInt(match[2]), 10);
            name = match[3].trim();
            price = parseFloat(match[4]);
        }
        // Pattern 2: Single Qty X Description: $Price
        else if ((match = line.match(/(\d{1,2})\s*(X|x)\s*([^:]+?)\s*:\s*\$?(\d+\.\d{2})/i))) {
            qty = Math.min(parseInt(match[1]), 10);
            name = match[3].trim();
            price = parseFloat(match[4]);
        }
        // Pattern 3: Qty for $Total
        else if ((match = line.match(/(\d{1,2})\s*for\s*\$?(\d+\.\d{2})/i))) {
            qty = Math.min(parseInt(match[1]), 10);
            price = parseFloat(match[2]) / qty;
            name = line.replace(match[0], '').trim() || 'Item';
        }
        // Pattern 4: Qty lb/kg @ $Price
        else if ((match = line.match(/(\d+\.?\d*)\s*(lb|kg)?\s*@\s*\$?(\d+\.\d{2})/i))) {
            qty = Math.min(parseFloat(match[1]), 10);
            price = parseFloat(match[3]);
            name = line.replace(match[0], '').trim() || 'Weighted Item';
        }
        // Pattern 5: Description $Price (lenient for single-line totals)
        else if ((match = line.match(/(.+?)\s*\$?(\d+\.\d{2})/i))) {
            name = match[1].trim();
            price = parseFloat(match[2]);
            if (price > 0.01 && price < 50) {
                qty = 1;
                // Check if this might be a total line (e.g., "hosts MSTHRORD™ cag: $8.38")
                if (name.match(/(total|amount|due|cag)/i) && !hasItems) {
                    receiptTotal = price; // Use as fallback total
                } else if (name.split(/\s+/).length > 1) {
                    items.push({ name, price, qty });
                    hasItems = true;
                }
            }
        }

        if (match && name && price > 0.01 && price < 50) {
            items.push({ name, price, qty });
            hasItems = true;
        }
    });

    // Calculate total from items
    let calculatedTotal = items.reduce((sum, item) => sum + (item.price * item.qty), 0);
    // Override with receipt total if valid, or use calculated if no total found
    if (receiptTotal > 0) {
        total = receiptTotal;
    } else if (calculatedTotal > 0 && calculatedTotal < 1000) {
        total = calculatedTotal;
    } else if (items.length === 0 && receiptTotal === 0 && calculatedTotal === 0) {
        total = 0; // Fallback to 0 if no data
    }

    // Display detected items
    const ul = document.getElementById('itemsUl');
    ul.innerHTML = '';
    items.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'list-group-item item-row';
        li.innerHTML = `${item.qty} X ${item.name}: $${item.price.toFixed(2)} each, Total $${(item.price * item.qty).toFixed(2)}`;
        ul.appendChild(li);
    });
    document.getElementById('totalAmount').textContent = total.toFixed(2);
});

// Add Friend Button
document.getElementById('addFriendBtn').addEventListener('click', () => {
    const name = document.getElementById('friendName').value.trim();
    if (name && !friends.includes(name)) {
        friends.push(name);
        const li = document.createElement('li');
        li.className = 'list-group-item';
        li.textContent = name;
        document.getElementById('friendsList').appendChild(li);
        document.getElementById('friendName').value = '';
        updatePayerSelect();
    }
});

// Update payer dropdown for "One Pays" method
function updatePayerSelect() {
    const payerSelect = document.getElementById('payer');
    payerSelect.innerHTML = '';
    friends.forEach(friend => {
        const option = document.createElement('option');
        option.value = friend;
        option.textContent = friend;
        payerSelect.appendChild(option);
    });
}

// Handle Split Method Change
document.getElementById('splitMethod').addEventListener('change', (e) => {
    const method = e.target.value;
    document.getElementById('onePaysSelect').style.display = method === 'onePays' ? 'block' : 'none';
    document.getElementById('customInputs').style.display = method === 'custom' ? 'block' : 'none';
    
    if (method === 'custom') {
        const customDiv = document.getElementById('customInputs');
        customDiv.innerHTML = '';
        friends.forEach(friend => {
            const input = document.createElement('input');
            input.type = 'number';
            input.placeholder = `${friend}'s share`;
            input.className = 'form-control mt-1';
            input.dataset.friend = friend;
            customDiv.appendChild(input);
        });
    }
    
    if (method === 'itemized') {
        const itemRows = document.querySelectorAll('.item-row');
        itemRows.forEach(row => {
            if (!row.querySelector('select')) {
                const select = document.createElement('select');
                select.className = 'form-select form-select-sm';
                friends.forEach(friend => {
                    const option = document.createElement('option');
                    option.value = friend;
                    option.textContent = friend;
                    select.appendChild(option);
                });
                row.innerHTML += ' Assigned to: ';
                row.appendChild(select);
            }
        });
    } else {
        document.querySelectorAll('.item-row select').forEach(select => select.parentNode.removeChild(select));
        document.querySelectorAll('.item-row').forEach(row => {
            if (row.innerHTML.includes('Assigned to:')) {
                row.innerHTML = row.innerHTML.split(' Assigned to:')[0];
            }
        });
    }
});

// Calculate Split Button
document.getElementById('splitBtn').addEventListener('click', () => {
    if (friends.length < 2) return alert('Add at least 2 friends!');
    if (items.length === 0) return alert('Process a bill first!');
    
    const method = document.getElementById('splitMethod').value;
    const results = {};
    friends.forEach(f => results[f] = 0);
    
    let output = '';
    
    if (method === 'equal') {
        const share = total / friends.length;
        friends.forEach(f => results[f] = share.toFixed(2));
        output = friends.map(f => `${f} owes $${results[f]}`).join('\n');
    } else if (method === 'itemized') {
        const itemRows = document.querySelectorAll('.item-row');
        itemRows.forEach((row, index) => {
            const select = row.querySelector('select');
            if (select) {
                const assigned = select.value;
                results[assigned] += items[index].price * items[index].qty;
            }
        });
        friends.forEach(f => results[f] = results[f].toFixed(2));
        output = friends.map(f => `${f} owes $${results[f]}`).join('\n');
    } else if (method === 'onePays') {
        const payer = document.getElementById('payer').value;
        const share = total / friends.length;
        output = `${payer} pays full $${total.toFixed(2)}\n`;
        friends.forEach(f => {
            if (f !== payer) output += `${f} reimburses ${payer} $${share.toFixed(2)}\n`;
        });
    } else if (method === 'custom') {
        const inputs = document.querySelectorAll('#customInputs input');
        let customTotal = 0;
        inputs.forEach(input => {
            const share = parseFloat(input.value) || 0;
            const f = input.dataset.friend;
            results[f] = share.toFixed(2);
            customTotal += share;
        });
        if (Math.abs(customTotal - total) > 0.01) {
            output += `Warning: Custom shares sum to $${customTotal.toFixed(2)} (should be $${total.toFixed(2)})\n`;
        }
        output += friends.map(f => `${f} pays $${results[f]}`).join('\n');
    }
    
    document.getElementById('resultsPre').textContent = output;
});