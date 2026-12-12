OriginPass on the public Etherlink Shadownet testnet (chain id 127823): evidence of one funded run

Date and time:      12 Dec 2026, 21:18 UTC (22:18 CET)
TAR id:             urn:tar:eip155.127823:0x1c488f73f4feefe2ee06d129fc35db0719ac6485
Contract address:   0x1c488f73f4feefe2ee06d129fc35db0719ac6485
Explorer:           https://shadownet.explorer.etherlink.com/address/0x1c488f73f4feefe2ee06d129fc35db0719ac6485
Versions:           2 (v1 "manufactured", v2 "shipped")
Product:            Rugova Solid Walnut Dining Table ("Fill example", fictional demo data)
Registry wallet:    0xc76EDeAe17CA6F0Fb64a63468202408473F104ca (new wallet, test XTZ from the faucet; key only in the git-ignored .env)
Transactions:       v1 contract deployment 0x9644c61066a4631bfc843165705d4b283316993cf560529237a97bd8794d42c4 (block 7809017)
                    v2 checksum push       0x0405124cf48d6c11659196005a0c1e8e2a30982fe0f824b959dffad60036de10 (block 7809019)
Profile TAR:        urn:tar:eip155.127823:0x41262e767e230bff62ee8eaa0e04ce72e0c44a09 (ProductPassport profile, registered by the app on start)
Cost:               0.0763 test XTZ for 3 transactions (profile, passport, v2)

Checked directly against https://node.shadownet.etherlink.com (eth_call, not through the app):
  totalVersions() = 2
  v1 getChecksum(0) = 0x6b6cf8d08de2f965a22252ee98cec1e5cb395871180cee0e52da5c1d0a01569f = SHA-256(JCS(data v1)) = Registry checksum
  v2 getChecksum(1) = 0x56289b378e7dcc75c554278a5e9106a4227c4b91a30b1f0b552db72cbbc1bcc5 = SHA-256(JCS(data v2)) = Registry checksum

s1-verify-green-shadownet.png   Public verify page (OriginPass in Shadownet mode, port 3001): "Verified on-chain, 2 of 2 versions",
                                smart contract 0x1c48...6485, chain 127823, "Issued by 0x8aD0...9Cf018, signature valid".
s2-explorer-contract.png        The same contract on the Etherlink Shadownet explorer (Blockscout): created by the Registry wallet
                                0xc7...04ca, creation transaction Success, 2 transactions, 2 logs.

The same timed demo test (scripts/demo-flow.js with DEMO_BASE_URL=http://localhost:3001) passed 9/9 in 17.1 s on Shadownet.
