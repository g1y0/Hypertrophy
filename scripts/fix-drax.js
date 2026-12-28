// Fixes the invisible drag preview in react-native-drax 1.1.0 on React Native 0.85+.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'node_modules', 'react-native-drax');
let changed = 0;

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      const code = fs.readFileSync(file, 'utf8');
      const fixed = code.replace(/StyleSheet\.absoluteFillObject\b/g, 'StyleSheet.absoluteFill');
      if (fixed !== code) {
        fs.writeFileSync(file, fixed);
        changed++;
        console.log('Patched', path.relative(root, file));
      }
    }
  }
}

walk(path.join(root, 'src'));
walk(path.join(root, 'lib'));
console.log(`Done. ${changed} file(s) changed.`);