export function numberToWordsIndian(num: number): string {
  if (!Number.isFinite(num) || num <= 0) {
    return "Rupees Zero Only";
  }

  const roundedTotal = Math.round(num * 100) / 100;
  const rupees = Math.floor(roundedTotal);
  const paise = Math.round((roundedTotal - rupees) * 100);

  const singleDigits = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const doubleDigits = ["", "Ten", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const teenDigits = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];

  function getTwoDigitWord(n: number): string {
    if (n === 0) return "";
    if (n < 10) return singleDigits[n];
    if (n >= 10 && n < 20) return teenDigits[n - 10];
    return doubleDigits[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + singleDigits[n % 10] : "");
  }

  function convertSection(n: number): string {
    if (n === 0) return "";
    if (n < 100) return getTwoDigitWord(n);
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return singleDigits[h] + " Hundred" + (rem > 0 ? " " + getTwoDigitWord(rem) : "");
  }

  function convertNumber(val: number): string {
    if (val === 0) return "Zero";
    
    const crores = Math.floor(val / 10000000);
    let remaining = val % 10000000;

    const lakhs = Math.floor(remaining / 100000);
    remaining = remaining % 100000;

    const thousands = Math.floor(remaining / 1000);
    remaining = remaining % 1000;

    const hundreds = Math.floor(remaining / 100);
    remaining = remaining % 100;

    const tensAndUnits = remaining;

    const parts: string[] = [];

    if (crores > 0) {
      parts.push(convertNumber(crores) + " Crore");
    }
    if (lakhs > 0) {
      parts.push(convertSection(lakhs) + " Lakh");
    }
    if (thousands > 0) {
      parts.push(convertSection(thousands) + " Thousand");
    }
    if (hundreds > 0) {
      parts.push(singleDigits[hundreds] + " Hundred");
    }
    if (tensAndUnits > 0) {
      parts.push(getTwoDigitWord(tensAndUnits));
    }

    return parts.join(" ");
  }

  if (rupees === 0 && paise === 0) return "Rupees Zero Only";

  let result = "";
  if (rupees > 0) {
    result += "Rupees " + convertNumber(rupees);
  }
  
  if (paise > 0) {
    if (result !== "") {
      result += " and " + getTwoDigitWord(paise) + " Paise";
    } else {
      result += getTwoDigitWord(paise) + " Paise";
    }
  }

  return result + " Only";
}
