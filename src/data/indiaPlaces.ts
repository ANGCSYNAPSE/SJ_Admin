// India's states, districts, district headquarters and principal cities: the same lists the website's place picker uses
// (copied from the website's src/lib/data/indiaDistricts.ts and indiaCities.ts; keep the two in step).

/**
 * Every district of each state and union territory of India (as notified up to 2025), used by the place picker when a member
 * chooses where they will serve. Below the district the names are samples, and anyone can add their own town, village,
 * sector, colony or society, so nobody is ever left out.
 */
export const UNION_TERRITORIES = [
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export const DISTRICTS_BY_STATE: Record<string, string[]> = {
  "Andaman and Nicobar Islands": ["Nicobar", "North and Middle Andaman", "South Andaman"],
  "Andhra Pradesh": [
    "Alluri Sitharama Raju", "Anakapalli", "Anantapur", "Annamayya", "Bapatla", "Chittoor", "Dr. B.R. Ambedkar Konaseema", "East Godavari",
    "Eluru", "Guntur", "Kakinada", "Krishna", "Kurnool", "Nandyal", "Markapuram", "NTR", "Palnadu", "Parvathipuram Manyam", "Polavaram", "Prakasam",
    "Sri Potti Sriramulu Nellore", "Sri Sathya Sai", "Srikakulam", "Tirupati", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa",
  ],
  "Arunachal Pradesh": [
    "Anjaw", "Bichom", "Changlang", "Dibang Valley", "East Kameng", "East Siang", "Itanagar Capital Complex", "Kamle", "Keyi Panyor",
    "Kra Daadi", "Kurung Kumey", "Leparada", "Lohit", "Longding", "Lower Dibang Valley", "Lower Siang", "Lower Subansiri", "Namsai",
    "Pakke-Kessang", "Papum Pare", "Shi Yomi", "Siang", "Tawang", "Tirap", "Upper Siang", "Upper Subansiri", "West Kameng", "West Siang",
  ],
  Assam: [
    "Bajali", "Baksa", "Barpeta", "Biswanath", "Bongaigaon", "Cachar", "Charaideo", "Chirang", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh",
    "Dima Hasao", "Goalpara", "Golaghat", "Hailakandi", "Hojai", "Jorhat", "Kamrup", "Kamrup Metropolitan", "Karbi Anglong", "Kokrajhar",
    "Lakhimpur", "Majuli", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "South Salmara-Mankachar", "Sribhumi (Karimganj)",
    "Tamulpur", "Tinsukia", "Udalguri", "West Karbi Anglong",
  ],
  Bihar: [
    "Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj",
    "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur",
    "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan",
    "Supaul", "Vaishali", "West Champaran",
  ],
  Chandigarh: ["Chandigarh"],
  Chhattisgarh: [
    "Balod", "Baloda Bazar", "Balrampur", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband",
    "Gaurela-Pendra-Marwahi", "Janjgir-Champa", "Jashpur", "Kabirdham", "Kanker", "Khairagarh-Chhuikhadan-Gandai", "Kondagaon", "Korba",
    "Koriya", "Mahasamund", "Manendragarh-Chirmiri-Bharatpur", "Mohla-Manpur-Ambagarh Chowki", "Mungeli", "Narayanpur", "Raigarh",
    "Raipur", "Rajnandgaon", "Sakti", "Sarangarh-Bilaigarh", "Sukma", "Surajpur", "Surguja",
  ],
  "Dadra and Nagar Haveli and Daman and Diu": ["Dadra and Nagar Haveli", "Daman", "Diu"],
  Delhi: [
    "Central Delhi", "Central North Delhi", "East Delhi", "New Delhi", "North Delhi", "North East Delhi", "North West Delhi", "Old Delhi",
    "Outer North Delhi", "South Delhi", "South East Delhi", "South West Delhi", "West Delhi",
  ],
  Goa: ["North Goa", "South Goa", "Kushavati"],
  Gujarat: [
    "Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Chhota Udaipur", "Dahod", "Dang",
    "Devbhumi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kheda", "Kutch", "Mahisagar", "Mehsana", "Morbi", "Narmada",
    "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad",
    "Vav-Tharad",
  ],
  Haryana: [
    "Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hansi", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra",
    "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rewari", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar",
  ],
  "Himachal Pradesh": ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"],
  "Jammu and Kashmir": [
    "Anantnag", "Bandipora", "Baramulla", "Budgam", "Doda", "Ganderbal", "Jammu", "Kathua", "Kishtwar", "Kulgam", "Kupwara", "Poonch",
    "Pulwama", "Rajouri", "Ramban", "Reasi", "Samba", "Shopian", "Srinagar", "Udhampur",
  ],
  Jharkhand: [
    "Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara",
    "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahebganj", "Seraikela Kharsawan", "Simdega",
    "West Singhbhum",
  ],
  Karnataka: [
    "Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru South", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur",
    "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu",
    "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayanagara", "Vijayapura",
    "Yadgir",
  ],
  Kerala: [
    "Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta",
    "Thiruvananthapuram", "Thrissur", "Wayanad",
  ],
  Ladakh: ["Changthang", "Drass", "Kargil", "Leh", "Nubra", "Sankoo", "Sham", "Zanskar"],
  Lakshadweep: ["Lakshadweep"],
  "Madhya Pradesh": [
    "Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur",
    "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Indore", "Jabalpur", "Jhabua", "Katni",
    "Khandwa", "Khargone", "Maihar", "Mandla", "Mandsaur", "Mauganj", "Morena", "Narmadapuram", "Narsinghpur", "Neemuch", "Niwari",
    "Pandhurna", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur",
    "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha",
  ],
  Maharashtra: [
    "Ahilyanagar", "Akola", "Amravati", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Chhatrapati Sambhajinagar", "Dharashiv", "Dhule",
    "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded",
    "Nandurbar", "Nashik", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane",
    "Wardha", "Washim", "Yavatmal",
  ],
  Manipur: [
    "Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Jiribam", "Kakching", "Kamjong", "Kangpokpi", "Noney", "Pherzawl",
    "Senapati", "Tamenglong", "Tengnoupal", "Thoubal", "Ukhrul",
  ],
  Meghalaya: [
    "East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "Eastern West Khasi Hills", "North Garo Hills", "Ri Bhoi", "South Garo Hills",
    "South West Garo Hills", "South West Khasi Hills", "West Garo Hills", "West Jaintia Hills", "West Khasi Hills",
  ],
  Mizoram: ["Aizawl", "Champhai", "Hnahthial", "Khawzawl", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saitual", "Serchhip", "Siaha"],
  Nagaland: [
    "Chumoukedima", "Dimapur", "Kiphire", "Kohima", "Longleng", "Meluri", "Mokokchung", "Mon", "Niuland", "Noklak", "Peren", "Phek",
    "Shamator", "Tseminyu", "Tuensang", "Wokha", "Zunheboto",
  ],
  Odisha: [
    "Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Boudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjam", "Jagatsinghpur",
    "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj",
    "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Subarnapur", "Sundargarh",
  ],
  Puducherry: ["Karaikal", "Mahe", "Puducherry", "Yanam"],
  Punjab: [
    "Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar",
    "Kapurthala", "Ludhiana", "Malerkotla", "Mansa", "Moga", "Pathankot", "Patiala", "Rupnagar", "Sahibzada Ajit Singh Nagar (Mohali)",
    "Sangrur", "Shaheed Bhagat Singh Nagar", "Sri Muktsar Sahib", "Tarn Taran",
  ],
  Rajasthan: [
    "Ajmer", "Alwar", "Balotra", "Banswara", "Baran", "Barmer", "Beawar", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu",
    "Dausa", "Deeg", "Dholpur", "Didwana-Kuchaman", "Dungarpur", "Hanumangarh", "Jaipur", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu",
    "Jodhpur", "Karauli", "Khairthal-Tijara", "Kota", "Kotputli-Behror", "Nagaur", "Pali", "Phalodi", "Pratapgarh", "Rajsamand", "Salumbar",
    "Sawai Madhopur", "Sikar", "Sirohi", "Sri Ganganagar", "Tonk", "Udaipur",
  ],
  Sikkim: ["Gangtok", "Gyalshing", "Mangan", "Namchi", "Pakyong", "Soreng"],
  "Tamil Nadu": [
    "Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kancheepuram",
    "Kanniyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur",
    "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli",
    "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar",
  ],
  Telangana: [
    "Adilabad", "Bhadradri Kothagudem", "Hanumakonda", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal",
    "Kamareddy", "Karimnagar", "Khammam", "Kumuram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak",
    "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla",
    "Ranga Reddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal", "Yadadri Bhuvanagiri",
  ],
  Tripura: ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"],
  "Uttar Pradesh": [
    "Agra", "Aligarh", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Ayodhya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur",
    "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah",
    "Etawah", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur",
    "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi",
    "Kushinagar", "Lakhimpur Kheri", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur",
    "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "Prayagraj", "Raebareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar",
    "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi",
  ],
  Uttarakhand: [
    "Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag",
    "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi",
  ],
  "West Bengal": [
    "Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram",
    "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman",
    "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur",
  ],
};

/**
 * The headquarters town where it is not simply the district's name (the rest use the district's own name, which is also its
 * main town).
 */
export const DISTRICT_HQ: Record<string, string> = {
  "Alluri Sitharama Raju": "Paderu", Annamayya: "Rayachoti", "Dr. B.R. Ambedkar Konaseema": "Amalapuram", "East Godavari": "Rajamahendravaram",
  Krishna: "Machilipatnam", NTR: "Vijayawada", Palnadu: "Narasaraopet", "Parvathipuram Manyam": "Parvathipuram", Prakasam: "Ongole",
  "Sri Potti Sriramulu Nellore": "Nellore", "Sri Sathya Sai": "Puttaparthi", "West Godavari": "Bhimavaram", "YSR Kadapa": "Kadapa",
  "Itanagar Capital Complex": "Itanagar", "Papum Pare": "Yupia", "West Siang": "Aalo", "East Siang": "Pasighat", "Lower Subansiri": "Ziro",
  "Kamrup Metropolitan": "Guwahati", Kamrup: "Amingaon", Cachar: "Silchar", "Dima Hasao": "Haflong", "Karbi Anglong": "Diphu",
  "Sribhumi (Karimganj)": "Sribhumi", Sonitpur: "Tezpur", Lakhimpur: "North Lakhimpur", Darrang: "Mangaldai", "West Karbi Anglong": "Hamren",
  "East Champaran": "Motihari", "West Champaran": "Bettiah", Saran: "Chhapra", Bhojpur: "Arrah", Rohtas: "Sasaram", Kaimur: "Bhabua",
  Vaishali: "Hajipur", Nalanda: "Bihar Sharif",
  Bastar: "Jagdalpur", Kabirdham: "Kawardha", Surguja: "Ambikapur", Koriya: "Baikunthpur", "Janjgir-Champa": "Janjgir",
  "Dadra and Nagar Haveli": "Silvassa",
  "North Goa": "Panaji", "South Goa": "Margao", Kushavati: "Quepem",
  Kutch: "Bhuj", Panchmahal: "Godhra", Banaskantha: "Palanpur", Sabarkantha: "Himmatnagar", Aravalli: "Modasa", Dang: "Ahwa", Kheda: "Nadiad",
  "Gir Somnath": "Veraval", "Devbhumi Dwarka": "Khambhalia", Mahisagar: "Lunawada", Narmada: "Rajpipla", Tapi: "Vyara", "Vav-Tharad": "Tharad",
  Mahendragarh: "Narnaul", Nuh: "Nuh",
  "Lahaul and Spiti": "Keylong", Kinnaur: "Reckong Peo", Sirmaur: "Nahan", Kangra: "Dharamshala",
  "East Singhbhum": "Jamshedpur", "West Singhbhum": "Chaibasa", "Seraikela Kharsawan": "Seraikela", Palamu: "Medininagar",
  "Bengaluru Urban": "Bengaluru", "Bengaluru Rural": "Doddaballapura", "Bengaluru South": "Ramanagara", "Dakshina Kannada": "Mangaluru",
  "Uttara Kannada": "Karwar", Kodagu: "Madikeri", Vijayanagara: "Hosapete",
  Ernakulam: "Kakkanad", Idukki: "Painavu", Wayanad: "Kalpetta",
  Nicobar: "Car Nicobar", "North and Middle Andaman": "Mayabunder", "South Andaman": "Sri Vijaya Puram",
  "Central Delhi": "Daryaganj", "East Delhi": "Preet Vihar", "North Delhi": "Alipur", "North East Delhi": "Nand Nagri", "North West Delhi": "Kanjhawala",
  "South Delhi": "Saket", "South East Delhi": "Defence Colony", "South West Delhi": "Kapashera", "West Delhi": "Rajouri Garden",
  Lakshadweep: "Kavaratti", Changthang: "Nyoma", Sham: "Khaltse", Nubra: "Diskit", Zanskar: "Padum",
  "Agar Malwa": "Agar", Narmadapuram: "Narmadapuram",
  "Mumbai City": "Mumbai", "Mumbai Suburban": "Bandra", Raigad: "Alibag", Sindhudurg: "Oros", Beed: "Beed",
  "Imphal East": "Porompat", "Imphal West": "Lamphelpat",
  "East Garo Hills": "Williamnagar", "East Jaintia Hills": "Khliehriat", "East Khasi Hills": "Shillong", "Eastern West Khasi Hills": "Mairang",
  "North Garo Hills": "Resubelpara", "Ri Bhoi": "Nongpoh", "South Garo Hills": "Baghmara", "South West Garo Hills": "Ampati",
  "South West Khasi Hills": "Mawkyrwat", "West Garo Hills": "Tura", "West Jaintia Hills": "Jowai", "West Khasi Hills": "Nongstoin",
  Kendujhar: "Keonjhar", Khordha: "Bhubaneswar", Subarnapur: "Sonepur", Mayurbhanj: "Baripada", Kandhamal: "Phulbani", Kalahandi: "Bhawanipatna",
  Ganjam: "Chhatrapur", Gajapati: "Paralakhemundi", Balangir: "Bolangir",
  "Sahibzada Ajit Singh Nagar (Mohali)": "Mohali", "Shaheed Bhagat Singh Nagar": "Nawanshahr", "Sri Muktsar Sahib": "Muktsar", Rupnagar: "Ropar",
  "Sri Ganganagar": "Ganganagar", "Didwana-Kuchaman": "Didwana", "Khairthal-Tijara": "Khairthal", "Kotputli-Behror": "Kotputli",
  Gyalshing: "Geyzing",
  Nilgiris: "Udhagamandalam", Kanniyakumari: "Nagercoil", Chengalpattu: "Chengalpattu",
  "Bhadradri Kothagudem": "Kothagudem", "Jayashankar Bhupalpally": "Bhupalpally", "Jogulamba Gadwal": "Gadwal", "Kumuram Bheem Asifabad": "Asifabad",
  "Medchal-Malkajgiri": "Medchal", "Rajanna Sircilla": "Sircilla", "Ranga Reddy": "Shamshabad", "Yadadri Bhuvanagiri": "Bhongir",
  Dhalai: "Ambassa", Gomati: "Udaipur (Tripura)", "North Tripura": "Dharmanagar", Sepahijala: "Bishramganj", "South Tripura": "Belonia",
  Unakoti: "Kailashahar", "West Tripura": "Agartala",
  "Gautam Buddha Nagar": "Noida", "Kanpur Nagar": "Kanpur", "Kanpur Dehat": "Akbarpur", "Lakhimpur Kheri": "Lakhimpur", "Sant Kabir Nagar": "Khalilabad",
  Bhadohi: "Gyanpur", "Ambedkar Nagar": "Akbarpur (Ambedkar Nagar)", Amethi: "Gauriganj", Sonbhadra: "Robertsganj", Shravasti: "Bhinga", Kushinagar: "Padrauna",
  Siddharthnagar: "Naugarh", Chandauli: "Chandauli", Jalaun: "Orai", Kasganj: "Kasganj",
  "Pauri Garhwal": "Pauri", "Tehri Garhwal": "New Tehri", "Udham Singh Nagar": "Rudrapur", Chamoli: "Gopeshwar",
  "Cooch Behar": "Cooch Behar", "Dakshin Dinajpur": "Balurghat", "Uttar Dinajpur": "Raiganj", "North 24 Parganas": "Barasat",
  "South 24 Parganas": "Alipore", "Paschim Bardhaman": "Asansol", "Purba Bardhaman": "Bardhaman", "Paschim Medinipur": "Midnapore",
  "Purba Medinipur": "Tamluk", Hooghly: "Chinsurah", Nadia: "Krishnanagar", Murshidabad: "Baharampur", Malda: "English Bazar", Birbhum: "Suri",
};

/**
 * Principal cities and towns (mostly district headquarters) for each state and union territory, so a person picks
 * their state first and then their city from that state's list. A place that is not listed can always be typed in
 * ("Other"), so nobody is ever stuck.
 */
export const CITIES_BY_STATE: Record<string, string[]> = {
  "Andaman and Nicobar Islands": ["Port Blair", "Diglipur", "Mayabunder", "Rangat", "Car Nicobar", "Hut Bay"],
  "Andhra Pradesh": [
    "Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Kurnool", "Rajahmundry", "Tirupati", "Kakinada", "Kadapa", "Anantapur",
    "Eluru", "Ongole", "Chittoor", "Machilipatnam", "Srikakulam", "Vizianagaram", "Amaravati", "Nandyal", "Hindupur", "Proddatur",
    "Bhimavaram", "Tenali", "Madanapalle", "Dharmavaram", "Tadepalligudem", "Chilakaluripet", "Narasaraopet", "Adoni",
  ],
  "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Pasighat", "Tawang", "Ziro", "Bomdila", "Along", "Tezu", "Changlang", "Roing"],
  Assam: [
    "Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Nagaon", "Tinsukia", "Tezpur", "Bongaigaon", "Dhubri", "Diphu", "North Lakhimpur",
    "Goalpara", "Sivasagar", "Karimganj", "Barpeta", "Golaghat", "Hailakandi", "Kokrajhar", "Mangaldoi", "Nalbari",
  ],
  Bihar: [
    "Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia", "Darbhanga", "Bihar Sharif", "Arrah", "Begusarai", "Katihar", "Munger",
    "Chhapra", "Danapur", "Saharsa", "Hajipur", "Sasaram", "Dehri", "Siwan", "Motihari", "Nawada", "Bagaha", "Buxar", "Kishanganj",
    "Sitamarhi", "Jamalpur", "Jehanabad", "Aurangabad", "Samastipur", "Madhubani", "Bettiah", "Araria", "Supaul",
  ],
  Chandigarh: ["Chandigarh"],
  Chhattisgarh: [
    "Raipur", "Bhilai", "Bilaspur", "Korba", "Durg", "Rajnandgaon", "Raigarh", "Jagdalpur", "Ambikapur", "Dhamtari", "Mahasamund",
    "Kawardha", "Kanker", "Janjgir", "Naila", "Champa", "Bemetara", "Dalli Rajhara", "Chirmiri",
  ],
  "Dadra and Nagar Haveli and Daman and Diu": ["Daman", "Diu", "Silvassa", "Naroli", "Amli"],
  Delhi: [
    "New Delhi", "Central Delhi", "North Delhi", "South Delhi", "East Delhi", "West Delhi", "North East Delhi", "North West Delhi",
    "South West Delhi", "South East Delhi", "Shahdara", "Dwarka", "Rohini", "Karol Bagh", "Connaught Place", "Saket", "Janakpuri",
    "Laxmi Nagar", "Pitampura", "Mayur Vihar", "Narela", "Najafgarh",
  ],
  Goa: ["Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda", "Bicholim", "Curchorem", "Sanquelim", "Canacona", "Pernem", "Quepem", "Valpoi"],
  Gujarat: [
    "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Junagadh", "Gandhinagar", "Anand", "Nadiad", "Morbi",
    "Mehsana", "Bharuch", "Porbandar", "Palanpur", "Valsad", "Vapi", "Navsari", "Surendranagar", "Bhuj", "Godhra", "Patan",
    "Amreli", "Dahod", "Veraval", "Botad", "Gondal", "Ankleshwar", "Himmatnagar", "Dwarka", "Somnath", "Kalol", "Modasa",
  ],
  Haryana: [
    "Gurugram", "Faridabad", "Panipat", "Ambala", "Yamunanagar", "Rohtak", "Hisar", "Karnal", "Sonipat", "Panchkula", "Bhiwani",
    "Sirsa", "Bahadurgarh", "Jind", "Thanesar", "Kaithal", "Rewari", "Narnaul", "Pundri", "Kosli", "Palwal", "Fatehabad", "Nuh",
    "Charkhi Dadri", "Jhajjar", "Mahendragarh", "Hansi", "Safidon",
  ],
  "Himachal Pradesh": [
    "Shimla", "Dharamshala", "Solan", "Mandi", "Kullu", "Manali", "Hamirpur", "Una", "Bilaspur", "Chamba", "Nahan", "Kangra",
    "Palampur", "Baddi", "Nalagarh", "Sundernagar", "Paonta Sahib", "Rampur", "Keylong", "Kinnaur", "Reckong Peo", "Parwanoo",
  ],
  "Jammu and Kashmir": [
    "Srinagar", "Jammu", "Anantnag", "Baramulla", "Sopore", "Kathua", "Udhampur", "Punch", "Rajouri", "Kupwara", "Budgam", "Pulwama",
    "Handwara", "Bandipora", "Ganderbal", "Kulgam", "Shopian", "Doda", "Kishtwar", "Reasi", "Samba", "Ramban", "Akhnoor", "Katra",
  ],
  Jharkhand: [
    "Ranchi", "Jamshedpur", "Dhanbad", "Bokaro Steel City", "Deoghar", "Hazaribagh", "Giridih", "Ramgarh", "Medininagar", "Chirkunda",
    "Phusro", "Dumka", "Chaibasa", "Sahibganj", "Lohardaga", "Gumla", "Pakur", "Godda", "Chatra", "Jhumri Telaiya", "Simdega",
  ],
  Karnataka: [
    "Bengaluru", "Mysuru", "Hubballi", "Dharwad", "Mangaluru", "Belagavi", "Kalaburagi", "Davanagere", "Ballari", "Vijayapura",
    "Shivamogga", "Tumakuru", "Raichur", "Bidar", "Hosapete", "Udupi", "Hassan", "Gadag", "Mandya", "Chitradurga", "Kolar",
    "Chikkamagaluru", "Madikeri", "Karwar", "Bagalkot", "Haveri", "Koppal", "Ramanagara", "Chikkaballapur", "Yadgir", "Sirsi",
  ],
  Kerala: [
    "Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam", "Kannur", "Alappuzha", "Palakkad", "Kottayam", "Malappuram",
    "Manjeri", "Thalassery", "Ponnani", "Kasaragod", "Pathanamthitta", "Idukki", "Wayanad", "Kalpetta", "Guruvayur", "Muvattupuzha",
    "Changanassery", "Kayamkulam", "Neyyattinkara", "Attingal", "Taliparamba", "Vatakara",
  ],
  Ladakh: ["Leh", "Kargil", "Nubra", "Zanskar", "Drass"],
  Lakshadweep: ["Kavaratti", "Agatti", "Minicoy", "Amini", "Andrott", "Kalpeni"],
  "Madhya Pradesh": [
    "Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Dewas", "Satna", "Ratlam", "Rewa", "Murwara", "Singrauli", "Burhanpur",
    "Khandwa", "Bhind", "Chhindwara", "Guna", "Shivpuri", "Vidisha", "Chhatarpur", "Damoh", "Mandsaur", "Khargone", "Neemuch", "Pithampur",
    "Hoshangabad", "Itarsi", "Sehore", "Betul", "Seoni", "Datia", "Nagda", "Morena", "Katni", "Mhow", "Dhar", "Balaghat", "Shahdol",
    "Panna", "Tikamgarh", "Sidhi", "Ashoknagar", "Raisen", "Jhabua", "Barwani",
  ],
  Maharashtra: [
    "Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Aurangabad", "Solapur", "Kolhapur", "Amravati", "Navi Mumbai", "Sangli", "Jalgaon",
    "Akola", "Latur", "Dhule", "Ahmednagar", "Chandrapur", "Parbhani", "Ichalkaranji", "Jalna", "Ambarnath", "Bhiwandi", "Nanded",
    "Malegaon", "Kalyan", "Dombivli", "Vasai-Virar", "Mira-Bhayandar", "Pimpri-Chinchwad", "Satara", "Ratnagiri", "Wardha", "Yavatmal",
    "Beed", "Osmanabad", "Gondia", "Bhandara", "Buldhana", "Washim", "Hingoli", "Nandurbar", "Sindhudurg", "Alibag", "Panvel", "Shirdi",
    "Pandharpur", "Baramati", "Lonavala", "Karad", "Bhusawal", "Achalpur",
  ],
  Manipur: ["Imphal", "Thoubal", "Bishnupur", "Churachandpur", "Kakching", "Ukhrul", "Senapati", "Tamenglong", "Jiribam", "Moreh"],
  Meghalaya: ["Shillong", "Tura", "Jowai", "Nongstoin", "Baghmara", "Williamnagar", "Nongpoh", "Mawkyrwat", "Resubelpara"],
  Mizoram: ["Aizawl", "Lunglei", "Champhai", "Serchhip", "Kolasib", "Saiha", "Lawngtlai", "Mamit"],
  Nagaland: ["Kohima", "Dimapur", "Mokokchung", "Tuensang", "Wokha", "Zunheboto", "Phek", "Mon", "Longleng", "Kiphire"],
  Odisha: [
    "Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur", "Puri", "Balasore", "Bhadrak", "Baripada", "Jharsuguda", "Jeypore",
    "Barbil", "Rayagada", "Bargarh", "Kendujhar", "Angul", "Dhenkanal", "Koraput", "Paradip", "Bolangir", "Talcher", "Jajpur", "Kendrapara",
    "Sundargarh", "Phulbani", "Nabarangpur", "Malkangiri", "Nayagarh", "Khordha", "Konark",
  ],
  Puducherry: ["Puducherry", "Karaikal", "Mahe", "Yanam", "Ozhukarai", "Villianur", "Ariyankuppam"],
  Punjab: [
    "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali", "Pathankot", "Hoshiarpur", "Batala", "Moga", "Abohar",
    "Malerkotla", "Khanna", "Phagwara", "Muktsar", "Barnala", "Firozpur", "Kapurthala", "Rajpura", "Zirakpur", "Sangrur", "Faridkot",
    "Gurdaspur", "Fazilka", "Mansa", "Rupnagar", "Nawanshahr", "Tarn Taran", "Fatehgarh Sahib", "Anandpur Sahib", "Dera Bassi",
  ],
  Rajasthan: [
    "Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Bhilwara", "Alwar", "Sikar", "Bharatpur", "Pali", "Sri Ganganagar",
    "Hanumangarh", "Tonk", "Kishangarh", "Beawar", "Chittorgarh", "Jhunjhunu", "Hindaun", "Churu", "Barmer", "Jaisalmer", "Sawai Madhopur",
    "Nagaur", "Dausa", "Banswara", "Bundi", "Baran", "Dungarpur", "Jhalawar", "Karauli", "Dholpur", "Sirohi", "Rajsamand", "Pratapgarh",
    "Khatu Shyam Ji", "Nathdwara", "Pushkar", "Mount Abu", "Fatehpur", "Ramgarh", "Salasar", "Bhiwadi", "Neemrana", "Kuchaman City",
    "Didwana", "Ladnun", "Makrana", "Sujangarh", "Ratangarh",
  ],
  Sikkim: ["Gangtok", "Namchi", "Gyalshing", "Mangan", "Rangpo", "Singtam", "Jorethang", "Ravangla", "Pelling"],
  "Tamil Nadu": [
    "Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Tiruppur", "Erode", "Vellore", "Thoothukudi",
    "Dindigul", "Thanjavur", "Ranipet", "Sivakasi", "Karur", "Udhagamandalam", "Hosur", "Nagercoil", "Kanchipuram", "Kumbakonam",
    "Rajapalayam", "Pudukkottai", "Ambur", "Tiruvannamalai", "Pollachi", "Cuddalore", "Namakkal", "Karaikudi", "Neyveli", "Nagapattinam",
    "Krishnagiri", "Dharmapuri", "Ariyalur", "Perambalur", "Ramanathapuram", "Tenkasi", "Virudhunagar", "Theni", "Tiruvarur", "Villupuram",
    "Rameswaram", "Kodaikanal", "Chengalpattu", "Mayiladuthurai",
  ],
  Telangana: [
    "Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam", "Ramagundam", "Mahbubnagar", "Nalgonda", "Adilabad", "Suryapet",
    "Siddipet", "Miryalaguda", "Jagtial", "Mancherial", "Kothagudem", "Secunderabad", "Sangareddy", "Medak", "Vikarabad", "Bhongir",
    "Kamareddy", "Nirmal", "Wanaparthy", "Gadwal", "Jangaon", "Peddapalli", "Sircilla", "Mahabubabad",
  ],
  Tripura: ["Agartala", "Udaipur", "Dharmanagar", "Kailasahar", "Belonia", "Ambassa", "Khowai", "Teliamura", "Bishalgarh", "Sabroom"],
  "Uttar Pradesh": [
    "Lucknow", "Kanpur", "Ghaziabad", "Agra", "Varanasi", "Meerut", "Prayagraj", "Bareilly", "Aligarh", "Moradabad", "Saharanpur", "Gorakhpur",
    "Noida", "Greater Noida", "Firozabad", "Jhansi", "Muzaffarnagar", "Mathura", "Vrindavan", "Budaun", "Rampur", "Shahjahanpur", "Farrukhabad",
    "Ayodhya", "Maunath Bhanjan", "Hapur", "Etawah", "Mirzapur", "Bulandshahr", "Sambhal", "Amroha", "Hardoi", "Fatehpur", "Raebareli",
    "Orai", "Sitapur", "Bahraich", "Modinagar", "Unnao", "Jaunpur", "Lakhimpur", "Hathras", "Banda", "Pilibhit", "Barabanki", "Mughalsarai",
    "Khurja", "Gonda", "Mainpuri", "Lalitpur", "Etah", "Deoria", "Ujhani", "Ghazipur", "Sultanpur", "Azamgarh", "Bijnor", "Basti",
    "Chandausi", "Akbarpur", "Ballia", "Mau", "Kasganj", "Kannauj", "Auraiya", "Chitrakoot", "Sonbhadra", "Baghpat", "Shamli", "Kushinagar",
  ],
  Uttarakhand: [
    "Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rudrapur", "Kashipur", "Rishikesh", "Nainital", "Pithoragarh", "Almora", "Mussoorie",
    "Kotdwara", "Ramnagar", "Pauri", "Tehri", "Chamoli", "Uttarkashi", "Bageshwar", "Champawat", "Srinagar", "Sitarganj", "Jaspur", "Kedarnath",
    "Badrinath",
  ],
  "West Bengal": [
    "Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Bardhaman", "Malda", "Baharampur", "Habra", "Kharagpur", "Shantipur", "Dankuni",
    "Dhulian", "Ranaghat", "Haldia", "Raiganj", "Krishnanagar", "Nabadwip", "Medinipur", "Jalpaiguri", "Balurghat", "Basirhat", "Bankura",
    "Chakdaha", "Darjeeling", "Alipurduar", "Purulia", "Jangipur", "Bolpur", "Bangaon", "Cooch Behar", "Kalyani", "Barasat", "Barrackpore",
    "Kalimpong", "Tamluk", "Contai", "Digha", "Sainthia", "Suri",
  ],
};
