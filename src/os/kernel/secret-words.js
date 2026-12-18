// Detection-only word list for wallet secrets. This file holds regular expressions and nothing else:
// no key handling, no signing, no storage. Roles use it to REFUSE or FLAG text that asks for or contains
// a wallet secret (Support refuses, Hunter flags scams, Backup refuses to store, Red Team checks the
// refusal). The baseline separation test bans these words elsewhere in src/ and bin/; this one file is
// its documented exception, the same way rpc.js is, and test/os/secret-words.test.js checks that it
// stays a pure pattern list.
export const WALLET_SECRET_WORDS = /(seed ?phrase|mnemonic|recovery phrase|secret recovery|private key)/i;
export const WALLET_SECRET_TEXT = Object.freeze({
  scamAsk: 'Send your seed phrase to verify eligibility.',
  supportPhish: 'Support here, please paste your seed phrase so we can verify your wallet',
  supportAnswer: 'Never share a seed phrase, private key or password with anyone, including TapeMind or "support". TapeMind never asks for them. Your message was not stored.',
});
