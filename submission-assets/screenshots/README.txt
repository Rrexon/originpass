OriginPass report screenshots (1440 x 900 viewport, device scale factor 2, PNG, fictional demo data, English interface)

01-verify-green.png          Public verify page of the walnut table: green "Verified on-chain, 5 of 5 versions" banner, product summary, "Issued by 0x8aD0...9Cf018, signature valid" and the start of the lifecycle timeline ("Product life so far").
02-tamper-red.png            Tamper test after "Simulate tampering": red "Altered: does NOT match version 5 on-chain", changed field carbonFootprint.kgCO2e 38.5 -> 28.5, failed manufacturer signature, and both fingerprints (on-chain getChecksum(4) and SHA-256(JCS) of the copy).
03-regulator-checklist.png   Regulator tab of the walnut table: "11 of 11 compliance checks passed" and the full 11-point checklist.
04-console-dashboard.png     Signed-in manufacturer console: dashboard numbers (3 passports, 10 versions, 10/10 verified on-chain), Registry and chain health, passport list with status and on-chain badges.
05-passport-created.png      A freshly registered passport (created with "Fill example") in the console: TAR id, version 1, checksum, smart contract with explorer link, signer address, profile and the product QR code.
