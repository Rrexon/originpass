// EN / SQ (Albanian) switch for the INTERFACE text. Passport data (product names, materials, certificates…) is never
// translated: it is the signed, on-chain-anchored record and must be shown exactly as issued.
//
// How it works: pages render in English; when Albanian is selected, a MutationObserver translates interface text
// nodes and placeholder/title/aria-label attributes as they appear, using the dictionary and patterns below.
// Text inside code, .mono, textarea, pre and [data-no-i18n] is left alone. Switching language reloads the page.

const KEY = 'op-lang';
export const LANGS = ['en', 'sq'];

export function lang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) {
    try { localStorage.setItem(KEY, q); } catch {}
    return q;
  }
  try { return LANGS.includes(localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : 'en'; } catch { return 'en'; }
}
// Albanian dates only where the browser ships Albanian locale data (full Chrome/Edge/Firefox do); otherwise en-GB.
const SQ_OK = (() => { try { return Intl.DateTimeFormat.supportedLocalesOf(['sq']).length > 0; } catch { return false; } })();
export const locale = () => (lang() === 'sq' && SQ_OK ? 'sq-AL' : 'en-GB');

export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch {}
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.set('lang', l); location.href = u.href; } else location.reload();
}

// ---------------------------------------------------------------- dictionary (exact interface strings)
const STATUS = {
  manufactured: 'prodhuar', 'in stock': 'në stok', shipped: 'dërguar', sold: 'shitur', 'in use': 'në përdorim',
  repaired: 'riparuar', 'end of life': 'fund i jetës', recycled: 'ricikluar', unknown: 'i panjohur',
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const D = {
  // header, navigation, footer
  'Skip to content': 'Kalo te përmbajtja',
  'Digital Product Passports · Made in Kosovo': 'Pasaporta Digjitale të Produkteve · Prodhuar në Kosovë',
  Console: 'Paneli', Verify: 'Verifiko', 'Demo passport': 'Pasaporta demo', Main: 'Kryesore',
  'Public view': 'Pamje publike', 'Log out': 'Dil', Registry: 'Regjistri', Chain: 'Zinxhiri',
  'Compellio Registry API': 'API e Regjistrit Compellio', 'Blockchain RPC': 'RPC e blockchain-it',
  'Signed in to the manufacturer console': 'Jeni kyçur në panelin e prodhuesit',
  'No login needed to verify a passport': 'Për të verifikuar një pasaportë nuk duhet kyçje',
  Language: 'Gjuha',
  'OriginPass proof of concept · Compellio Registry API (DCAP.Web) · local test chain 31337 · all demo data is fictional':
    'OriginPass, provë koncepti · API e Regjistrit Compellio (DCAP.Web) · zinxhir lokal testimi 31337 · të gjitha të dhënat demo janë fiktive',
  "OriginPass proof of concept · data from the Compellio Registry API · checksums from each passport's smart contract · demo data is fictional":
    'OriginPass, provë koncepti · të dhënat nga API e Regjistrit Compellio · shumat e kontrollit nga kontrata inteligjente e secilës pasaportë · të dhënat demo janë fiktive',
  Copied: 'U kopjua', 'Copy not available here': 'Kopjimi nuk është i disponueshëm këtu',

  // login
  'Manufacturer console': 'Paneli i prodhuesit', 'Sign in': 'Kyçu',
  "Only the manufacturer issues and updates passports. Buyers, regulators and recyclers don't need an account: the public passport page is open to everyone.":
    'Vetëm prodhuesi lëshon dhe përditëson pasaportat. Blerësit, rregullatorët dhe ricikluesit nuk kanë nevojë për llogari: faqja publike e pasaportës është e hapur për të gjithë.',
  'User name': 'Emri i përdoruesit', Password: 'Fjalëkalimi', 'Set in': 'Vendoset në', ') by': ') nga',
  'Verify a passport without signing in →': 'Verifiko një pasaportë pa u kyçur →',
  'Wrong user name or password.': 'Emri i përdoruesit ose fjalëkalimi është i gabuar.',
  'Too many failed attempts. Try again in 10 minutes.': 'Shumë përpjekje të dështuara. Provoni sërish pas 10 minutash.',
  'Sign in to the manufacturer console first.': 'Fillimisht kyçuni në panelin e prodhuesit.',
  'Console login is not configured: run "npm run setup" (it sets CONSOLE_PASSWORD in .env), then restart the server.':
    'Kyçja në panel nuk është konfiguruar: ekzekutoni "npm run setup" (vendos CONSOLE_PASSWORD në .env), pastaj riniseni serverin.',

  // console: dashboard and list
  'Product passports': 'Pasaportat e produkteve',
  "Issue Digital Product Passports and record each product's life. Every change becomes a new version anchored on-chain.":
    'Lëshoni pasaporta digjitale të produkteve dhe regjistroni jetën e çdo produkti. Çdo ndryshim bëhet një version i ri i ankoruar në blockchain.',
  'New passport': 'Pasaportë e re', 'Passports issued': 'Pasaporta të lëshuara', 'Versions recorded': 'Versione të regjistruara',
  'Versions verified on-chain': 'Versione të verifikuara në blockchain', 'Compellio Registry': 'Regjistri Compellio',
  'Queue idle': 'Radha e lirë', 'Blockchain offline': 'Blockchain-i jashtë linje', 'Registry unreachable': 'Regjistri i paarritshëm',
  Overview: 'Përmbledhje', Passports: 'Pasaportat', Passport: 'Pasaporta', 'Search passports': 'Kërko pasaporta',
  'Filter by status': 'Filtro sipas statusit', 'All statuses': 'Të gjitha statuset', 'on-chain': 'në blockchain',
  'Search name, batch, serial, id…': 'Kërko emër, seri, id…',
  'No passport matches this search.': 'Asnjë pasaportë nuk përputhet me këtë kërkim.',
  'No passports yet.': 'Ende nuk ka pasaporta.', 'No passports yet': 'Ende nuk ka pasaporta',
  'Create your first Digital Product Passport, or load three demo passports with':
    'Krijoni pasaportën tuaj të parë digjitale, ose ngarkoni tri pasaporta demo me',
  'All versions match the on-chain checksums': 'Të gjitha versionet përputhen me shumat e kontrollit në blockchain',
  'The OriginPass server is not responding.': 'Serveri OriginPass nuk përgjigjet.', 'Restart it with': 'Riniseni me',
  'The Compellio Registry API is not reachable.': 'API e Regjistrit Compellio nuk arrihet.',
  'The blockchain is not reachable.': 'Blockchain-i nuk arrihet.',
  'Start Docker Desktop, then run': 'Nisni Docker Desktop, pastaj ekzekutoni',
  "in the project folder. Passports can't be created or verified until it's back.":
    'në dosjen e projektit. Pasaportat nuk mund të krijohen ose verifikohen derisa të rikthehet.',

  // console: create form
  'Create a passport': 'Krijo një pasaportë', 'Issue a new product passport': 'Lësho një pasaportë të re produkti',
  'Registered as a Token Asset Record on the Compellio Registry; its SHA-256 checksum is anchored in its own smart contract.':
    'Regjistrohet si Token Asset Record në Regjistrin Compellio; shuma e kontrollit SHA-256 ankorohet në kontratën e vet inteligjente.',
  'Fill example': 'Plotëso shembullin', Product: 'Produkti', 'What it is and how to identify this exact item.': 'Çfarë është dhe si identifikohet pikërisht ky artikull.',
  'Product name': 'Emri i produktit', 'Enter the product name.': 'Shkruani emrin e produktit.', Category: 'Kategoria', Model: 'Modeli',
  'Batch / lot': 'Seria / partia', 'Serial number': 'Numri serik', Dimensions: 'Dimensionet', 'Weight (kg)': 'Pesha (kg)',
  'Manufactured on': 'Data e prodhimit', Description: 'Përshkrimi', 'Manufacturer & origin': 'Prodhuesi dhe origjina',
  'Who made it and where.': 'Kush e prodhoi dhe ku.', 'Manufacturer name': 'Emri i prodhuesit',
  "Enter the manufacturer's name.": 'Shkruani emrin e prodhuesit.', 'Business registration no.': 'Nr. i regjistrimit të biznesit',
  Address: 'Adresa', Contact: 'Kontakti', 'Country of origin': 'Vendi i origjinës', 'ISO code, XK = Kosovo': 'Kodi ISO, XK = Kosova',
  'Materials & timber legality': 'Materialet dhe ligjshmëria e drurit',
  'Each material with its share of the product. For wood, add the species: legality documents then appear (EUDR).':
    'Çdo material me pjesën e vet në produkt. Për drurin shtoni llojin: atëherë shfaqen dokumentet e ligjshmërisë (EUDR).',
  'Add material': 'Shto material', Certificates: 'Certifikatat',
  'Issuer, number and expiry date: regulators see at a glance which are valid.':
    'Lëshuesi, numri dhe data e skadimit: rregullatorët shohin menjëherë cilat janë të vlefshme.',
  'Add certificate': 'Shto certifikatë', 'Compliance & carbon': 'Përputhshmëria dhe karboni',
  'EUDR due-diligence statement ref.': 'Ref. e deklaratës së kujdesit të duhur (EUDR)', 'HS code': 'Kodi HS',
  'Substances of concern': 'Substanca shqetësuese', 'Carbon footprint (kg CO₂e)': 'Gjurma e karbonit (kg CO₂e)', Method: 'Metoda',
  'System boundary': 'Kufiri i sistemit', 'Repair, disassembly & recycling': 'Riparimi, çmontimi dhe riciklimi',
  'What buyers and recyclers need at the end of life.': 'Çfarë u duhet blerësve dhe ricikluesve në fund të jetës.',
  'Repair instructions': 'Udhëzimet e riparimit', 'Spare parts': 'Pjesët rezervë', 'Disassembly steps': 'Hapat e çmontimit',
  'Recycling instructions': 'Udhëzimet e riciklimit', 'Register passport on the Registry': 'Regjistro pasaportën në Regjistër',
  Cancel: 'Anulo', Material: 'Materiali', 'Wood species': 'Lloji i drurit', 'Share %': 'Pjesa %', Origin: 'Origjina',
  'Harvest geolocation': 'Gjeolokacioni i prerjes', Recyclable: 'I riciklueshëm', 'Timber legality documents': 'Dokumentet e ligjshmërisë së drurit',
  Reference: 'Referenca', 'Forest region or supplier': 'Rajoni pyjor ose furnizuesi', 'lat, lon (wood only)': 'gjer., gjat. (vetëm për drurin)',
  'Document number': 'Numri i dokumentit', 'e.g. Kosovo Forest Agency': 'p.sh. Agjencia Pyjore e Kosovës', 'Certification body': 'Organi certifikues',
  'Composition adds up to 100 %': 'Përbërja arrin 100 %', 'Example data filled in (fictional demo data)': 'U plotësuan të dhëna shembull (të dhëna demo fiktive)',
  'Please fix the highlighted fields.': 'Ju lutem korrigjoni fushat e theksuara.',
  'One or two sentences a buyer will read.': "Një ose dy fjali që do t'i lexojë blerësi.", 'Registered company name': 'Emri i regjistruar i kompanisë',
  'Street, postcode, city': 'Rruga, kodi postar, qyteti', 'Email or phone': 'Email ose telefon',
  'Reference from the EU information system': 'Referenca nga sistemi informativ i BE-së',
  'One per line, or leave empty if none': "Një për rresht, ose lëreni bosh nëse s'ka",
  'How to care for and repair the product': 'Si mirëmbahet dhe riparohet produkti',
  'Which parts are available, and for how long': 'Cilat pjesë ofrohen dhe për sa kohë', 'One step per line': 'Një hap për rresht',
  'How each material should be recycled': 'Si duhet ricikluar secili material',

  // console: detail and events
  'Public page': 'Faqja publike', 'Print passport': 'Printo pasaportën', 'TAR id': 'ID e TAR', 'Latest version': 'Versioni i fundit',
  'Latest checksum': 'Shuma e fundit e kontrollit', 'Smart contract': 'Kontrata inteligjente', explorer: 'eksploruesi',
  'Signed by': 'Nënshkruar nga', 'not signed': 'e panënshkruar', 'Profile (@context)': 'Profili (@context)', 'Product QR code': 'Kodi QR i produktit',
  "Print on the product label. Scanning opens the public passport, verified on-chain in the reader's own browser.":
    'Printojeni në etiketën e produktit. Skanimi hap pasaportën publike, të verifikuar në blockchain në shfletuesin e vetë lexuesit.',
  'Copy TAR id': 'Kopjo ID-në e TAR', 'Copy checksum': 'Kopjo shumën e kontrollit', 'Copy profile id': 'Kopjo ID-në e profilit',
  'Copy public link': 'Kopjo lidhjen publike', 'Copy issuer address': 'Kopjo adresën e lëshuesit',
  'Record a lifecycle event': 'Regjistro një ngjarje të ciklit të jetës', 'Saved as a new version (': 'Ruhet si version i ri (',
  'to the Registry) with a new on-chain checksum. Earlier versions stay readable.':
    'në Regjistër) me një shumë të re kontrolli në blockchain. Versionet e mëparshme mbeten të lexueshme.',
  'Event type': 'Lloji i ngjarjes', 'New certificate': 'Certifikatë e re', 'Status change': 'Ndryshim statusi', Note: 'Shënim',
  'Certificate type': 'Lloji i certifikatës', 'Enter the certificate type.': 'Shkruani llojin e certifikatës.', Issuer: 'Lëshuesi',
  Number: 'Numri', 'Issued on': 'Lëshuar më', 'Valid until': 'E vlefshme deri', 'Must be after the issue date.': 'Duhet të jetë pas datës së lëshimit.',
  Scope: 'Fushëveprimi', Destination: 'Destinacioni', 'Shipping reference': 'Referenca e dërgesës', 'Repair reference': 'Referenca e riparimit',
  'New status': 'Statusi i ri', 'Recycling facility': 'Objekti i riciklimit', 'A note is required for this event.': 'Për këtë ngjarje kërkohet një shënim.',
  Actor: 'Aktori', 'Add event as new version': 'Shto ngjarjen si version të ri', 'Passport history': 'Historiku i pasaportës',
  'Every version as stored in the Registry, newest first.': 'Çdo version siç ruhet në Regjistër, më i riu në fillim.',
  'Certificate added': 'Certifikatë e shtuar', 'Passport issued': 'Pasaporta u lëshua', 'Issuing body': 'Organi lëshues',
  'Certificate number': 'Numri i certifikatës', 'Product or process covered': 'Produkti ose procesi i mbuluar',
  'Buyer, city, country': 'Blerësi, qyteti, shteti', 'CMR / AWB number': 'Numri CMR / AWB', 'Ticket or invoice number': 'Numri i tiketës ose faturës',
  'Name and city': 'Emri dhe qyteti', 'Optional: shown in the public history': 'Opsionale: shfaqet në historikun publik',
  'Defaults to the manufacturer': 'Si parazgjedhje, prodhuesi',
  'Registering passport': 'Duke regjistruar pasaportën', 'Recording event': 'Duke regjistruar ngjarjen',
  'Canonicalise the passport (JCS, RFC 8785)': 'Kanonizimi i pasaportës (JCS, RFC 8785)',
  'Fixed key order and formatting, so the hash is reproducible': 'Radhitje dhe formatim i fiksuar i çelësave, që hash-i të jetë i riprodhueshëm',
  "Compellio Registry deploys the passport's smart contract": 'Regjistri Compellio vendos kontratën inteligjente të pasaportës',
  'POST /api/v1/TAR · usually 4–5 seconds on the local chain': 'POST /api/v1/TAR · zakonisht 4–5 sekonda në zinxhirin lokal',
  'SHA-256 checksum anchored on-chain': 'Shuma e kontrollit SHA-256 ankorohet në blockchain',
  'Readable by anyone with getChecksum(version)': 'E lexueshme nga kushdo me getChecksum(version)',
  'Build the next version from the latest one': 'Ndërtohet versioni tjetër nga i fundit',
  'The full passport plus the new lifecycle entry': 'E gjithë pasaporta plus ngjarja e re e ciklit të jetës',
  'PUT the new version to the Registry': 'PUT i versionit të ri në Regjistër',
  "New checksum pushed to the passport's smart contract": 'Shuma e re e kontrollit dërgohet në kontratën inteligjente të pasaportës',
  'Earlier versions remain readable and verifiable': 'Versionet e mëparshme mbeten të lexueshme dhe të verifikueshme',
  'Passport registered on the Registry': 'Pasaporta u regjistrua në Regjistër',

  // friendly errors
  'The Compellio Registry is not reachable. Start Docker Desktop, then run: docker compose up -d':
    'Regjistri Compellio nuk arrihet. Nisni Docker Desktop, pastaj ekzekutoni: docker compose up -d',
  'The Compellio Registry is not reachable. Start Docker Desktop, then run:': 'Regjistri Compellio nuk arrihet. Nisni Docker Desktop, pastaj ekzekutoni:',
  'The Registry could not write to the blockchain (chain unreachable or wallet without funds). Check: docker compose ps':
    'Regjistri nuk mundi të shkruante në blockchain (zinxhiri i paarritshëm ose portofoli pa fonde). Kontrolloni: docker compose ps',
  'That does not look like a passport id. It should start with urn:tar:eip155.': 'Kjo nuk duket si ID pasaporte. Duhet të fillojë me urn:tar:eip155.',
  'The OriginPass server is not reachable. Is "npm start" still running?': 'Serveri OriginPass nuk arrihet. A po punon ende "npm start"?',
  'This passport was not found in the Registry. The id may be wrong, or the demo data was reset.':
    'Kjo pasaportë nuk u gjet në Regjistër. ID-ja mund të jetë e gabuar ose të dhënat demo janë rivendosur.',
  'Could not load this passport.': 'Kjo pasaportë nuk mund të ngarkohej.',

  // verify: lookup and search
  'Public verification': 'Verifikim publik', 'Verify a product passport': 'Verifiko një pasaportë produkti',
  'Scan the QR code on the product, or paste its passport id. Your browser checks it against the blockchain itself.':
    'Skanoni kodin QR në produkt ose ngjitni ID-në e pasaportës. Shfletuesi juaj e kontrollon vetë kundrejt blockchain-it.',
  'Passport (TAR) id': 'ID e pasaportës (TAR)', '…or search the Registry': '…ose kërkoni në Regjistër',
  'Searches the text of every record in the Compellio Registry (': 'Kërkon në tekstin e çdo regjistrimi në Regjistrin Compellio (',
  'Product name, batch, serial, manufacturer, certificate number…': 'Emri i produktit, seria, numri serik, prodhuesi, numri i certifikatës…',
  Search: 'Kërko', 'Passports issued on this server': 'Pasaporta të lëshuara në këtë server', 'other issuer': 'lëshues tjetër',
  'Type at least 2 characters.': 'Shkruani të paktën 2 karaktere.', 'Searching the Registry…': 'Duke kërkuar në Regjistër…',

  // verify: verdict and summary
  'Verified on-chain': 'Verifikuar në blockchain', 'How was this verified?': 'Si u verifikua?', 'Verification result': 'Rezultati i verifikimit',
  'Checking the blockchain…': 'Duke kontrolluar blockchain-in…',
  'Canonicalising, hashing and reading the smart contract': 'Duke kanonizuar, hash-uar dhe lexuar kontratën inteligjente',
  'Could not reach the blockchain': 'Blockchain-i nuk u arrit', 'This passport could not be verified right now': 'Kjo pasaportë nuk mund të verifikohej tani',
  'Does NOT match the blockchain': 'NUK përputhet me blockchain-in', 'The Registry and the blockchain disagree': 'Regjistri dhe blockchain-i nuk përputhen',
  'The data shown may have been altered. Do not rely on it.': 'Të dhënat e shfaqura mund të jenë ndryshuar. Mos u mbështetni në to.',
  profile: 'profili', 'The ProductPassport profile this record follows': 'Profili ProductPassport që ndjek ky regjistrim',
  'certificates valid': 'certifikata të vlefshme', versions: 'versione',
  'This passport was registered without a manufacturer signature. Its content is still verified against the blockchain.':
    'Kjo pasaportë u regjistrua pa nënshkrimin e prodhuesit. Përmbajtja e saj prapë verifikohet kundrejt blockchain-it.',
  'Issued by': 'Lëshuar nga', ', signature valid': ', nënshkrimi i vlefshëm', 'Signature NOT valid:': 'Nënshkrimi NUK është i vlefshëm:',
  'View as': 'Shiko si', Buyer: 'Blerësi', Regulator: 'Rregullatori', Recycler: 'Ricikluesi',

  // verify: buyer
  'Where it comes from': 'Nga vjen', Manufacturer: 'Prodhuesi', Manufactured: 'Prodhuar', 'Model / batch': 'Modeli / seria',
  'Size / weight': 'Madhësia / pesha', 'Carbon footprint': 'Gjurma e karbonit', 'Product life so far': 'Jeta e produktit deri tani',
  Materials: 'Materialet', Species: 'Lloji', Share: 'Pjesa', Certificate: 'Certifikata', Validity: 'Vlefshmëria', 'Material shares': 'Pjesët e materialeve',
  'None declared': 'Asnjë e deklaruar', None: 'Asnjë',

  // verify: regulator
  'compliance checks passed': 'kontrolle përputhshmërie të kaluara', 'checks passed · action needed': 'kontrolle të kaluara · kërkohet veprim',
  'Manufacturer and product identified': 'Prodhuesi dhe produkti të identifikuar', 'Country of origin declared': 'Vendi i origjinës i deklaruar',
  'Has at least one certificate': 'Ka të paktën një certifikatë', 'All certificates valid today (not expired)': 'Të gjitha certifikatat të vlefshme sot (jo të skaduara)',
  'All valid': 'Të gjitha të vlefshme', 'No certificates': 'Asnjë certifikatë',
  'Timber origin and legality documents present': 'Dokumentet e origjinës dhe ligjshmërisë së drurit të pranishme',
  'No wood material declared': 'Asnjë material druri i deklaruar',
  'EUDR due-diligence statement referenced': 'Deklarata e kujdesit të duhur (EUDR) e referuar', 'Customs classification (HS code)': 'Klasifikimi doganor (kodi HS)',
  'Material composition adds up to 100 %': 'Përbërja e materialeve arrin 100 %', 'Carbon footprint declared': 'Gjurma e karbonit e deklaruar',
  'Repair and recycling information available': 'Informacioni për riparim dhe riciklim i disponueshëm',
  'Every version matches its on-chain checksum': 'Çdo version përputhet me shumën e vet të kontrollit në blockchain',
  missing: 'mungon', 'verifying…': 'duke verifikuar…', 'no expiry date': 'pa datë skadimi', 'invalid date': 'datë e pavlefshme',
  'method not stated': 'metoda e pacaktuar', 'Documents on record': 'Dokumentet në dosje', Document: 'Dokumenti',
  'EUDR due-diligence statement': 'Deklarata e kujdesit të duhur (EUDR)', 'EU information system (TRACES)': 'Sistemi informativ i BE-së (TRACES)',
  'Demonstration rule set based on the data in the passport; it is not a legal assessment and does not contact issuing bodies.':
    'Grup rregullash demonstrues bazuar në të dhënat e pasaportës; nuk është vlerësim ligjor dhe nuk kontakton organet lëshuese.',

  // verify: recycler
  'recyclable (share of product)': 'i riciklueshëm (pjesa e produktit)', 'material fractions': 'fraksione materialesh',
  'current lifecycle status': 'statusi aktual i ciklit të jetës', 'Material breakdown': 'Ndarja e materialeve', Fraction: 'Fraksioni',
  yes: 'po', no: 'jo', Disassembly: 'Çmontimi', 'Repair & spare parts': 'Riparimi dhe pjesët rezervë', Recycling: 'Riciklimi',
  'Record content': 'Përmbajtja e regjistrimit',
  'This record is not an OriginPass product passport (for example the passport profile). Its integrity is still verified below.':
    'Ky regjistrim nuk është pasaportë produkti e OriginPass (për shembull profili i pasaportës). Integriteti i tij prapë verifikohet më poshtë.',

  // verify: history and proof
  'Passport history, version by version': 'Historiku i pasaportës, version pas versioni',
  'Each version is checked separately against the checksum its smart contract holds.':
    'Çdo version kontrollohet veçmas kundrejt shumës së kontrollit që mban kontrata e tij inteligjente.',
  unsigned: 'i panënshkruar', signed: 'i nënshkruar', 'bad signature': 'nënshkrim i pavlefshëm',
  'Registered without a manufacturer signature': 'Regjistruar pa nënshkrimin e prodhuesit',
  'Technical proof': 'Prova teknike', 'Hash computed here': 'Hash-i i llogaritur këtu', 'Checksum on-chain': 'Shuma e kontrollit në blockchain',
  'Registry reported': 'Raportuar nga Regjistri', 'Registry request': 'Kërkesa te Regjistri', 'Contract call': 'Thirrja e kontratës',
  'RPC endpoint': 'Pika fundore RPC', 'Bytes hashed (JCS)': 'Bajtët e hash-uar (JCS)', Signature: 'Nënshkrimi', 'Signed hash': 'Hash-i i nënshkruar',
  'none (registered without a manufacturer signature)': 'asnjë (regjistruar pa nënshkrimin e prodhuesit)',
  'Use this version in the tamper test': 'Përdor këtë version në testin e manipulimit',
  'Everything below ran in your browser just now. Nobody, including OriginPass, can fake a green result without changing the blockchain.':
    'Gjithçka më poshtë u ekzekutua tani në shfletuesin tuaj. Askush, as OriginPass, nuk mund të falsifikojë një rezultat të gjelbër pa ndryshuar blockchain-in.',
  'Fetched every version': 'U morën të gjitha versionet', 'Put it in standard form': 'U vendos në formë standarde',
  "Canonicalised each version with JCS (RFC 8785), so spacing and key order can't change the result.":
    'Çdo version u kanonizua me JCS (RFC 8785), që hapësirat dhe radhitja e çelësave të mos e ndryshojnë rezultatin.',
  'Computed its fingerprint': 'U llogarit gjurma e tij',
  'Hashed the canonical text with SHA-256 in this browser. One changed character gives a different hash.':
    'Teksti kanonik u hash-ua me SHA-256 në këtë shfletues. Një karakter i ndryshuar jep një hash tjetër.',
  'Compared with the blockchain': 'U krahasua me blockchain-in',
  "Read the fingerprint stored in this passport's own smart contract and compared the two.":
    'U lexua gjurma e ruajtur në kontratën inteligjente të vetë kësaj pasaporte dhe të dyja u krahasuan.',
  'Trust settings: which blockchain node to ask': 'Cilësimet e besimit: cilën nyje blockchain të pyesni',
  'Chain JSON-RPC endpoint': 'Pika fundore JSON-RPC e zinxhirit', 'Re-verify': 'Riverifiko', Default: 'Parazgjedhja',
  'is a read-only pass-through on this OriginPass server. To avoid trusting this server, enter a node you control (for this local demo:':
    'është kalim vetëm për lexim në këtë server OriginPass. Për të mos i besuar këtij serveri, shkruani një nyje që e kontrolloni vetë (për këtë demo lokale:',
  '); your browser then asks it directly.': '); atëherë shfletuesi juaj e pyet drejtpërdrejt.',

  // verify: tamper test
  'Tamper test: check any copy of this passport': 'Testi i manipulimit: kontrolloni çdo kopje të kësaj pasaporte',
  "Paste or edit a copy (for example one received by email). It is checked against the on-chain checksum. Formatting and key order don't matter; one changed character does.":
    'Ngjitni ose ndryshoni një kopje (për shembull një të marrë me email). Ajo kontrollohet kundrejt shumës së kontrollit në blockchain. Formatimi dhe radhitja e çelësave nuk kanë rëndësi; një karakter i ndryshuar po.',
  'Compare with': 'Krahaso me', 'Simulate tampering': 'Simulo manipulimin', 'Change formatting only': 'Ndrysho vetëm formatimin', Reset: 'Rikthe',
  'Passport JSON': 'JSON i pasaportës',
  'This copy has exactly the content the manufacturer anchored on the blockchain. Formatting differences are ignored.':
    'Kjo kopje ka saktësisht përmbajtjen që prodhuesi ankoroi në blockchain. Dallimet e formatimit nuk merren parasysh.',
  'The fingerprint of this copy differs from the one stored in the smart contract, so its content was changed after it was recorded.':
    'Gjurma e kësaj kopjeje ndryshon nga ajo e ruajtur në kontratën inteligjente, pra përmbajtja u ndryshua pasi u regjistrua.',
  'What changed (compared with the Registry copy)': 'Çfarë ndryshoi (krahasuar me kopjen e Regjistrit)',
  'Fingerprint of this copy · SHA-256(JCS)': 'Gjurma e kësaj kopjeje · SHA-256(JCS)', 'Not valid JSON': 'JSON i pavlefshëm',
  'Manufacturer signature:': 'Nënshkrimi i prodhuesit:', 'valid for this content': 'i vlefshëm për këtë përmbajtje',
  'content changed after signing': 'përmbajtja u ndryshua pas nënshkrimit',

  // print
  '← Public page': '← Faqja publike', 'Print / Save as PDF': 'Printo / Ruaj si PDF',
  'OriginPass · Digital Product Passport': 'OriginPass · Pasaportë digjitale e produktit', 'Scan to verify': 'Skano për të verifikuar',
  Batch: 'Seria', Serial: 'Nr. serik', Status: 'Statusi', 'Legality documents': 'Dokumentet e ligjshmërisë',
  'Repair & disassembly': 'Riparimi dhe çmontimi', 'Passport id (TAR):': 'ID e pasaportës (TAR):', 'Verify online:': 'Verifiko në internet:', History: 'Historiku', 'Does NOT match the on-chain checksum': 'NUK përputhet me shumën e kontrollit në blockchain',
};
for (const [k, v] of Object.entries(STATUS)) { D[k] = v; D[cap(k)] = cap(v); }

const st = (s) => STATUS[s] || STATUS[String(s).toLowerCase()] || s;
const vs = (n) => (Number(n) === 1 ? 'version' : 'versione');

// ---------------------------------------------------------------- patterns (interface strings with values in them)
const R = [
  [/^(.+) · Manufacturer$/, (m) => `${m[1]} · Prodhues`],
  [/^(\d+) of (\d+)$/, (m) => `${m[1]} nga ${m[2]}`],
  [/^(\d+) \/ (\d+) verified$/, (m) => `${m[1]} / ${m[2]} të verifikuara`],
  [/^by (.+)$/, (m) => `nga ${m[1]}`],
  [/^Made in (.+) \(([A-Z]{2})\)$/, (m) => `Prodhuar në ${m[1] === 'Kosovo' ? 'Kosovë' : m[1]} (${m[2]})`],
  [/^Chain (\d+)$/, (m) => `Zinxhiri ${m[1]}`],
  [/^Blockchain \(chain (\d+)\)$/, (m) => `Blockchain (zinxhiri ${m[1]})`],
  [/^(\d+) registering$/, (m) => `${m[1]} në regjistrim`],
  [/^e\.g\. (.+)$/, (m) => `p.sh. ${m[1]}`],
  [/^Batch (.+)$/, (m) => `Seria ${m[1]}`],
  [/^v(\d+) of (\d+)$/, (m) => `v${m[1]} nga ${m[2]}`],
  [/^verify v(\d+)$/, (m) => `verifiko v${m[1]}`],
  [/^Status: (.+?)( ·)?$/, (m) => `Statusi: ${st(m[1])}${m[2] || ''}`],
  [/^Document (\d+)$/, (m) => `Dokumenti ${m[1]}`],
  [/^Composition: (.+) of 100 %$/, (m) => `Përbërja: ${m[1]} nga 100 %`],
  [/^Material shares add up to (.+); they must add up to 100 %\.$/, (m) => `Pjesët e materialeve japin ${m[1]}; duhet të japin 100 %.`],
  [/^Version (\d+) recorded$/, (m) => `Versioni ${m[1]} u regjistrua`],
  [/^Checked in your browser at (.+) · smart contract$/, (m) => `Kontrolluar në shfletuesin tuaj në ${m[1]} · kontrata inteligjente`],
  [/^· chain (\d+)$/, (m) => `· zinxhiri ${m[1]}`],
  [/^(\d+) of (\d+) versions? match the blockchain record$/, (m) => `${m[1]} nga ${m[2]} ${vs(m[2])} përputhen me regjistrimin në blockchain`],
  [/^(\d+) of (\d+) versions? checked$/, (m) => `${m[1]} nga ${m[2]} ${vs(m[2])} të kontrolluara`],
  [/^(\d+) of (\d+) versions? differ from the on-chain checksum$/, (m) => `${m[1]} nga ${m[2]} ${vs(m[2])} ndryshojnë nga shuma e kontrollit në blockchain`],
  [/^v(\d+) · updated (.+)$/, (m) => `v${m[1]} · përditësuar më ${m[2]}`],
  [/^valid until (.+)$/, (m) => `e vlefshme deri më ${m[1]}`],
  [/^expired (.+)$/, (m) => `skadoi më ${m[1]}`],
  [/^expires in (\d+) days$/, (m) => `skadon për ${m[1]} ditë`],
  [/^Evaluated in your browser on (.+)$/, (m) => `Vlerësuar në shfletuesin tuaj më ${m[1]}`],
  [/^(.*) · batch (.*) · serial (.*)$/, (m) => `${m[1]} · seria ${m[2]} · nr. serik ${m[3]}`],
  [/^(\d+) certificate\(s\) on record$/, (m) => `${m[1]} certifikatë(a) në dosje`],
  [/^Expired: (.+)$/, (m) => `Skaduar: ${m[1]}`],
  [/^Expiring within 90 days: (.+)$/, (m) => `Skadojnë brenda 90 ditëve: ${m[1]}`],
  [/^Missing for: (.+)$/, (m) => `Mungojnë për: ${m[1]}`],
  [/^(.+) % declared$/, (m) => `${m[1]} % e deklaruar`],
  [/^repair (.) · recycling (.) · (?:(\d+) disassembly steps|no disassembly steps)$/,
    (m) => `riparim ${m[1]} · riciklim ${m[2]} · ${m[3] ? `${m[3]} hapa çmontimi` : 'pa hapa çmontimi'}`],
  [/^(\d+)\/(\d+) versions verified on-chain$/, (m) => `${m[1]}/${m[2]} versione të verifikuara në blockchain`],
  [/^(\d+) version\(s\) do NOT match$/, (m) => `${m[1]} version(e) NUK përputhen`],
  [/^at (.+)$/, (m) => `në ${m[1]}`],
  [/^Version (\d+)$/, (m) => `Versioni ${m[1]}`],
  [/^Version (\d+) \(latest\)$/, (m) => `Versioni ${m[1]} (i fundit)`],
  [/^Read (\d+) version\(s\) of this passport from the Compellio Registry\.$/, (m) => `U lexuan ${m[1]} version(e) të kësaj pasaporte nga Regjistri Compellio.`],
  [/^Authentic: identical to version (\d+) on-chain$/, (m) => `Autentike: identike me versionin ${m[1]} në blockchain`],
  [/^Altered: does NOT match version (\d+) on-chain$/, (m) => `E ndryshuar: NUK përputhet me versionin ${m[1]} në blockchain`],
  [/^Waiting for the on-chain checksum of version (\d+)…$/, (m) => `Në pritje të shumës së kontrollit të versionit ${m[1]} në blockchain…`],
  [/^Fingerprint on-chain · (.+)$/, (m) => `Gjurma në blockchain · ${m[1]}`],
  [/^matched in (.+) · latest (v\d+)$/, (m) => `gjetur në ${m[1]} · i fundit ${m[2]}`],
  [/^(\d+) records? \((\d+) matching versions?\)(, first 50 shown)?$/,
    (m) => `${m[1]} ${m[1] === '1' ? 'regjistrim' : 'regjistrime'} (${m[2]} ${vs(m[2])} që përputhen)${m[3] ? ', shfaqen 50 të parat' : ''}`],
  [/^No record in the Registry contains "(.+)"\.$/, (m) => `Asnjë regjistrim në Regjistër nuk përmban "${m[1]}".`],
  [/^(All (\d+) versions are signed with the same manufacturer key\.|Versions are signed with different keys\.|(\d+) of (\d+) versions carry a valid signature\.) The manufacturer signs each version with its own private key, so only the holder of that key could have issued this content\.$/,
    (m) => `${m[2] ? `Të ${m[2]} versionet janë nënshkruar me të njëjtin çelës të prodhuesit.` : m[3] ? `${m[3]} nga ${m[4]} versione kanë nënshkrim të vlefshëm.` : 'Versionet janë nënshkruar me çelësa të ndryshëm.'} Prodhuesi nënshkruan çdo version me çelësin e vet privat, kështu që vetëm mbajtësi i atij çelësi mund ta ketë lëshuar këtë përmbajtje.`],
  [/^Version (\d+) checksum:$/, (m) => `Shuma e kontrollit e versionit ${m[1]}:`],
  [/^Printed (.+)$/, (m) => `Printuar më ${m[1]}`],
  [/^Verified on-chain \(version (\d+) of (\d+)\)$/, (m) => `Verifikuar në blockchain (versioni ${m[1]} nga ${m[2]})`],
  [/^Could not verify: (.+)$/, (m) => `Nuk mund të verifikohej: ${m[1]}`],
  [/^(Not signed by the manufacturer\.|Issued by (0x[0-9a-fA-F]+), signature valid\.|Manufacturer signature NOT valid \((.+)\)\.) Checked (.+) · SHA-256\(JCS\) compared with (getChecksum\(\d+\)) on contract (0x[0-9a-fA-F]+)$/,
    (m) => `${m[2] ? `Lëshuar nga ${m[2]}, nënshkrimi i vlefshëm.` : m[3] ? `Nënshkrimi i prodhuesit NUK është i vlefshëm (${m[3]}).` : 'E panënshkruar nga prodhuesi.'} Kontrolluar më ${m[4]} · SHA-256(JCS) krahasuar me ${m[5]} në kontratën ${m[6]}`],
];

/** Albanian for one interface string, or null when it is not interface text we know. */
export function translate(s) {
  const core = String(s).trim().replace(/\s+/g, ' ');
  if (!core) return null;
  if (Object.prototype.hasOwnProperty.call(D, core)) return D[core];
  for (const [re, fn] of R) {
    const m = re.exec(core);
    if (m) return fn(m);
  }
  return null;
}

// ---------------------------------------------------------------- DOM translation
const SKIP = 'textarea, pre, code, .mono, script, style, [data-no-i18n]';
const ATTRS = ['placeholder', 'title', 'aria-label'];
const done = new WeakSet();

function textNode(n) {
  if (done.has(n) && n.__opShown === n.nodeValue) return;
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  const t = translate(n.nodeValue);
  if (t == null) return;
  const lead = /^\s*/.exec(n.nodeValue)[0];
  const trail = /\s*$/.exec(n.nodeValue)[0];
  const v = lead + t + trail;
  n.__opShown = v;
  done.add(n);
  if (n.nodeValue !== v) n.nodeValue = v;
}
function element(el) {
  if (el.closest && el.closest('script, style, [data-no-i18n]')) return;
  for (const a of ATTRS) {
    const v = el.getAttribute && el.getAttribute(a);
    if (!v || el['__op_' + a] === v) continue;
    const t = translate(v);
    if (t != null) { el['__op_' + a] = t; el.setAttribute(a, t); }
  }
  if (el.tagName === 'OPTION') {
    // option labels are text nodes; handled by the walker
  }
}
function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1) return;
  element(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) (n.nodeType === 3 ? textNode(n) : element(n));
}

let started = false;
export function initI18n() {
  if (started) return;
  started = true;
  const l = lang();
  document.documentElement.lang = l === 'sq' ? 'sq' : 'en';
  if (l !== 'sq') return;
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes') element(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

/** EN | SQ buttons for the header. */
export function langSwitchHtml() {
  const l = lang();
  const b = (code, label, name) => `<button type="button" data-lang="${code}" aria-pressed="${l === code}" title="${name}" data-no-i18n>${label}</button>`;
  return `<div class="lang-switch" role="group" aria-label="Language">${b('en', 'EN', 'English')}${b('sq', 'SQ', 'Shqip')}</div>`;
}
export function bindLangSwitch(root = document) {
  root.querySelectorAll('.lang-switch button').forEach((btn) => {
    btn.onclick = () => { if (btn.dataset.lang !== lang()) setLang(btn.dataset.lang); };
  });
}
