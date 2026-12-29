const COMMON_PASSWORDS = new Set([
  "11111111", "12341234", "123123123", "123321123", "12345678", "123456789", "1234567890", "12344321",
  "147258369", "987654321", "87654321", "0123456789", "123qweasd", "1q2w3e4r", "1q2w3e4r5t", "1qaz2wsx",
  "1qazxsw2", "a1b2c3d4", "abcd1234", "abc12345", "asdf1234", "q1w2e3r4", "qwer1234", "qwe123qwe",
  "zaq12wsx", "zxcvbnm1", "trustno1", "passw0rd", "p@ssw0rd", "p@ssword", "pa55word", "pass@123",
]);

// Rejected on their own and with only digits or symbols around them, such as "Password@123".
const COMMON_WORDS = new Set([
  "password", "passwords", "passwort", "mypassword", "changeme", "letmein", "welcome", "admin", "administrator",
  "qwerty", "qwertyui", "qwertyuiop", "asdfgh", "asdfghjk", "asdfghjkl", "zxcvbn", "zxcvbnm", "abcdefg", "abcdefgh",
  "abcdefghi", "iloveyou", "football", "baseball", "cricket", "princess", "sunshine", "superman", "batman",
  "dragon", "monkey", "shadow", "master", "computer", "internet", "samsung", "iphone", "india", "bharat",
  "krishna", "ganesh", "jaishreeram", "test", "testing", "user", "login", "secret", "specmine",
]);

const MIN_PERSONAL_LENGTH = 4;
const trimToWord = (value) => value.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");

const getPasswordProblem = (password, { name = "", email = "" } = {}) => {
  const value = password.toLowerCase();
  const word = trimToWord(value);

  if (COMMON_PASSWORDS.has(value) || COMMON_WORDS.has(word) || new Set(value).size < 3) {
    return "This password is too easy to guess. Choose a less common one";
  }

  const personal = [email, email.split("@")[0], name, name.replace(/\s+/g, ""), ...name.split(/\s+/)]
    .map((part) => part.toLowerCase())
    .filter((part) => part.length >= MIN_PERSONAL_LENGTH);
  if (personal.some((part) => part === value || (word && trimToWord(part) === word))) {
    return "Choose a password that isn't based on your name or email address";
  }

  return null;
};

export { getPasswordProblem };
