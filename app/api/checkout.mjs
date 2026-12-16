// Generated from server/checkout.ts by npm run build:api. Do not edit.

// public/model/abuse_model.json
var abuse_model_default = {
  format: "pawrunway-logit-v1",
  features: [
    "attempts_10m_ip",
    "cards_1h_device",
    "log_amount",
    "is_min_amount",
    "decline_ratio_1h",
    "log_dwell_s",
    "new_device",
    "method_card"
  ],
  mean: [
    1.605975,
    1.167125,
    3.4545558306444293,
    0.119225,
    0.11692274411660143,
    4.060744219021063,
    0.60725,
    0.36195
  ],
  std: [
    1.7280536168848815,
    0.878831176126688,
    0.9996727023197474,
    0.32405308210717504,
    0.1620242979665958,
    1.137675593031313,
    0.4883619953237733,
    0.4805644581750599
  ],
  coef: [
    0.9015752999597987,
    1.6877336410874164,
    -1.4789462246134486,
    0.11863989664075973,
    1.2065585910205219,
    -1.2412128988551951,
    1.3453516669330765,
    2.283350289780712
  ],
  intercept: -7.376689973566572,
  block_threshold: 0.9255050761067226,
  review_threshold: 0.34630086567509416,
  rules: {
    max_attempts_10m_ip: 5,
    max_cards_1h_device: 3,
    min_amount_rm: 5
  },
  synthetic: true
};

// public/model/meta.json
var meta_default = { version: "2026-12-16", features: ["Type", "Age", "Breed1", "Breed2", "Gender", "Color1", "Color2", "Color3", "MaturitySize", "FurLength", "Vaccinated", "Dewormed", "Sterilized", "Health", "Quantity", "Fee", "State", "VideoAmt", "PhotoAmt", "desc_words", "rescuer_listings"], categorical: ["Type", "Breed1", "Breed2", "Gender", "State"], labels: { breeds: [{ BreedID: 1, Type: 1, BreedName: "Affenpinscher" }, { BreedID: 2, Type: 1, BreedName: "Afghan Hound" }, { BreedID: 3, Type: 1, BreedName: "Airedale Terrier" }, { BreedID: 4, Type: 1, BreedName: "Akbash" }, { BreedID: 5, Type: 1, BreedName: "Akita" }, { BreedID: 6, Type: 1, BreedName: "Alaskan Malamute" }, { BreedID: 7, Type: 1, BreedName: "American Bulldog" }, { BreedID: 8, Type: 1, BreedName: "American Eskimo Dog" }, { BreedID: 9, Type: 1, BreedName: "American Hairless Terrier" }, { BreedID: 10, Type: 1, BreedName: "American Staffordshire Terrier" }, { BreedID: 11, Type: 1, BreedName: "American Water Spaniel" }, { BreedID: 12, Type: 1, BreedName: "Anatolian Shepherd" }, { BreedID: 13, Type: 1, BreedName: "Appenzell Mountain Dog" }, { BreedID: 14, Type: 1, BreedName: "Australian Cattle Dog/Blue Heeler" }, { BreedID: 15, Type: 1, BreedName: "Australian Kelpie" }, { BreedID: 16, Type: 1, BreedName: "Australian Shepherd" }, { BreedID: 17, Type: 1, BreedName: "Australian Terrier" }, { BreedID: 18, Type: 1, BreedName: "Basenji" }, { BreedID: 19, Type: 1, BreedName: "Basset Hound" }, { BreedID: 20, Type: 1, BreedName: "Beagle" }, { BreedID: 21, Type: 1, BreedName: "Bearded Collie" }, { BreedID: 22, Type: 1, BreedName: "Beauceron" }, { BreedID: 23, Type: 1, BreedName: "Bedlington Terrier" }, { BreedID: 24, Type: 1, BreedName: "Belgian Shepherd Dog Sheepdog" }, { BreedID: 25, Type: 1, BreedName: "Belgian Shepherd Laekenois" }, { BreedID: 26, Type: 1, BreedName: "Belgian Shepherd Malinois" }, { BreedID: 27, Type: 1, BreedName: "Belgian Shepherd Tervuren" }, { BreedID: 28, Type: 1, BreedName: "Bernese Mountain Dog" }, { BreedID: 29, Type: 1, BreedName: "Bichon Frise" }, { BreedID: 30, Type: 1, BreedName: "Black and Tan Coonhound" }, { BreedID: 31, Type: 1, BreedName: "Black Labrador Retriever" }, { BreedID: 32, Type: 1, BreedName: "Black Mouth Cur" }, { BreedID: 33, Type: 1, BreedName: "Black Russian Terrier" }, { BreedID: 34, Type: 1, BreedName: "Bloodhound" }, { BreedID: 35, Type: 1, BreedName: "Blue Lacy" }, { BreedID: 36, Type: 1, BreedName: "Bluetick Coonhound" }, { BreedID: 37, Type: 1, BreedName: "Boerboel" }, { BreedID: 38, Type: 1, BreedName: "Bolognese" }, { BreedID: 39, Type: 1, BreedName: "Border Collie" }, { BreedID: 40, Type: 1, BreedName: "Border Terrier" }, { BreedID: 41, Type: 1, BreedName: "Borzoi" }, { BreedID: 42, Type: 1, BreedName: "Boston Terrier" }, { BreedID: 43, Type: 1, BreedName: "Bouvier des Flanders" }, { BreedID: 44, Type: 1, BreedName: "Boxer" }, { BreedID: 45, Type: 1, BreedName: "Boykin Spaniel" }, { BreedID: 46, Type: 1, BreedName: "Briard" }, { BreedID: 47, Type: 1, BreedName: "Brittany Spaniel" }, { BreedID: 48, Type: 1, BreedName: "Brussels Griffon" }, { BreedID: 49, Type: 1, BreedName: "Bull Terrier" }, { BreedID: 50, Type: 1, BreedName: "Bullmastiff" }, { BreedID: 51, Type: 1, BreedName: "Cairn Terrier" }, { BreedID: 52, Type: 1, BreedName: "Canaan Dog" }, { BreedID: 53, Type: 1, BreedName: "Cane Corso Mastiff" }, { BreedID: 54, Type: 1, BreedName: "Carolina Dog" }, { BreedID: 55, Type: 1, BreedName: "Catahoula Leopard Dog" }, { BreedID: 56, Type: 1, BreedName: "Cattle Dog" }, { BreedID: 57, Type: 1, BreedName: "Caucasian Sheepdog (Caucasian Ovtcharka)" }, { BreedID: 58, Type: 1, BreedName: "Cavalier King Charles Spaniel" }, { BreedID: 59, Type: 1, BreedName: "Chesapeake Bay Retriever" }, { BreedID: 60, Type: 1, BreedName: "Chihuahua" }, { BreedID: 61, Type: 1, BreedName: "Chinese Crested Dog" }, { BreedID: 62, Type: 1, BreedName: "Chinese Foo Dog" }, { BreedID: 63, Type: 1, BreedName: "Chinook" }, { BreedID: 64, Type: 1, BreedName: "Chocolate Labrador Retriever" }, { BreedID: 65, Type: 1, BreedName: "Chow Chow" }, { BreedID: 66, Type: 1, BreedName: "Cirneco dell'Etna" }, { BreedID: 67, Type: 1, BreedName: "Clumber Spaniel" }, { BreedID: 68, Type: 1, BreedName: "Cockapoo" }, { BreedID: 69, Type: 1, BreedName: "Cocker Spaniel" }, { BreedID: 70, Type: 1, BreedName: "Collie" }, { BreedID: 71, Type: 1, BreedName: "Coonhound" }, { BreedID: 72, Type: 1, BreedName: "Corgi" }, { BreedID: 73, Type: 1, BreedName: "Coton de Tulear" }, { BreedID: 74, Type: 1, BreedName: "Curly-Coated Retriever" }, { BreedID: 75, Type: 1, BreedName: "Dachshund" }, { BreedID: 76, Type: 1, BreedName: "Dalmatian" }, { BreedID: 77, Type: 1, BreedName: "Dandi Dinmont Terrier" }, { BreedID: 78, Type: 1, BreedName: "Doberman Pinscher" }, { BreedID: 79, Type: 1, BreedName: "Dogo Argentino" }, { BreedID: 80, Type: 1, BreedName: "Dogue de Bordeaux" }, { BreedID: 81, Type: 1, BreedName: "Dutch Shepherd" }, { BreedID: 82, Type: 1, BreedName: "English Bulldog" }, { BreedID: 83, Type: 1, BreedName: "English Cocker Spaniel" }, { BreedID: 84, Type: 1, BreedName: "English Coonhound" }, { BreedID: 85, Type: 1, BreedName: "English Pointer" }, { BreedID: 86, Type: 1, BreedName: "English Setter" }, { BreedID: 87, Type: 1, BreedName: "English Shepherd" }, { BreedID: 88, Type: 1, BreedName: "English Springer Spaniel" }, { BreedID: 89, Type: 1, BreedName: "English Toy Spaniel" }, { BreedID: 90, Type: 1, BreedName: "Entlebucher" }, { BreedID: 91, Type: 1, BreedName: "Eskimo Dog" }, { BreedID: 92, Type: 1, BreedName: "Feist" }, { BreedID: 93, Type: 1, BreedName: "Field Spaniel" }, { BreedID: 94, Type: 1, BreedName: "Fila Brasileiro" }, { BreedID: 95, Type: 1, BreedName: "Finnish Lapphund" }, { BreedID: 96, Type: 1, BreedName: "Finnish Spitz" }, { BreedID: 97, Type: 1, BreedName: "Flat-coated Retriever" }, { BreedID: 98, Type: 1, BreedName: "Fox Terrier" }, { BreedID: 99, Type: 1, BreedName: "Foxhound" }, { BreedID: 100, Type: 1, BreedName: "French Bulldog" }, { BreedID: 101, Type: 1, BreedName: "Galgo Spanish Greyhound" }, { BreedID: 102, Type: 1, BreedName: "German Pinscher" }, { BreedID: 103, Type: 1, BreedName: "German Shepherd Dog" }, { BreedID: 104, Type: 1, BreedName: "German Shorthaired Pointer" }, { BreedID: 105, Type: 1, BreedName: "German Spitz" }, { BreedID: 106, Type: 1, BreedName: "German Wirehaired Pointer" }, { BreedID: 107, Type: 1, BreedName: "Giant Schnauzer" }, { BreedID: 108, Type: 1, BreedName: "Glen of Imaal Terrier" }, { BreedID: 109, Type: 1, BreedName: "Golden Retriever" }, { BreedID: 110, Type: 1, BreedName: "Gordon Setter" }, { BreedID: 111, Type: 1, BreedName: "Great Dane" }, { BreedID: 112, Type: 1, BreedName: "Great Pyrenees" }, { BreedID: 113, Type: 1, BreedName: "Greater Swiss Mountain Dog" }, { BreedID: 114, Type: 1, BreedName: "Greyhound" }, { BreedID: 115, Type: 1, BreedName: "Harrier" }, { BreedID: 116, Type: 1, BreedName: "Havanese" }, { BreedID: 117, Type: 1, BreedName: "Hound" }, { BreedID: 118, Type: 1, BreedName: "Hovawart" }, { BreedID: 119, Type: 1, BreedName: "Husky" }, { BreedID: 120, Type: 1, BreedName: "Ibizan Hound" }, { BreedID: 121, Type: 1, BreedName: "Illyrian Sheepdog" }, { BreedID: 122, Type: 1, BreedName: "Irish Setter" }, { BreedID: 123, Type: 1, BreedName: "Irish Terrier" }, { BreedID: 124, Type: 1, BreedName: "Irish Water Spaniel" }, { BreedID: 125, Type: 1, BreedName: "Irish Wolfhound" }, { BreedID: 126, Type: 1, BreedName: "Italian Greyhound" }, { BreedID: 127, Type: 1, BreedName: "Italian Spinone" }, { BreedID: 128, Type: 1, BreedName: "Jack Russell Terrier" }, { BreedID: 129, Type: 1, BreedName: "Jack Russell Terrier (Parson Russell Terrier)" }, { BreedID: 130, Type: 1, BreedName: "Japanese Chin" }, { BreedID: 131, Type: 1, BreedName: "Jindo" }, { BreedID: 132, Type: 1, BreedName: "Kai Dog" }, { BreedID: 133, Type: 1, BreedName: "Karelian Bear Dog" }, { BreedID: 134, Type: 1, BreedName: "Keeshond" }, { BreedID: 135, Type: 1, BreedName: "Kerry Blue Terrier" }, { BreedID: 136, Type: 1, BreedName: "Kishu" }, { BreedID: 137, Type: 1, BreedName: "Klee Kai" }, { BreedID: 138, Type: 1, BreedName: "Komondor" }, { BreedID: 139, Type: 1, BreedName: "Kuvasz" }, { BreedID: 140, Type: 1, BreedName: "Kyi Leo" }, { BreedID: 141, Type: 1, BreedName: "Labrador Retriever" }, { BreedID: 142, Type: 1, BreedName: "Lakeland Terrier" }, { BreedID: 143, Type: 1, BreedName: "Lancashire Heeler" }, { BreedID: 144, Type: 1, BreedName: "Leonberger" }, { BreedID: 145, Type: 1, BreedName: "Lhasa Apso" }, { BreedID: 146, Type: 1, BreedName: "Lowchen" }, { BreedID: 147, Type: 1, BreedName: "Maltese" }, { BreedID: 148, Type: 1, BreedName: "Manchester Terrier" }, { BreedID: 149, Type: 1, BreedName: "Maremma Sheepdog" }, { BreedID: 150, Type: 1, BreedName: "Mastiff" }, { BreedID: 151, Type: 1, BreedName: "McNab" }, { BreedID: 152, Type: 1, BreedName: "Miniature Pinscher" }, { BreedID: 153, Type: 1, BreedName: "Mountain Cur" }, { BreedID: 154, Type: 1, BreedName: "Mountain Dog" }, { BreedID: 155, Type: 1, BreedName: "Munsterlander" }, { BreedID: 156, Type: 1, BreedName: "Neapolitan Mastiff" }, { BreedID: 157, Type: 1, BreedName: "New Guinea Singing Dog" }, { BreedID: 158, Type: 1, BreedName: "Newfoundland Dog" }, { BreedID: 159, Type: 1, BreedName: "Norfolk Terrier" }, { BreedID: 160, Type: 1, BreedName: "Norwegian Buhund" }, { BreedID: 161, Type: 1, BreedName: "Norwegian Elkhound" }, { BreedID: 162, Type: 1, BreedName: "Norwegian Lundehund" }, { BreedID: 163, Type: 1, BreedName: "Norwich Terrier" }, { BreedID: 164, Type: 1, BreedName: "Nova Scotia Duck-Tolling Retriever" }, { BreedID: 165, Type: 1, BreedName: "Old English Sheepdog" }, { BreedID: 166, Type: 1, BreedName: "Otterhound" }, { BreedID: 167, Type: 1, BreedName: "Papillon" }, { BreedID: 168, Type: 1, BreedName: "Patterdale Terrier (Fell Terrier)" }, { BreedID: 169, Type: 1, BreedName: "Pekingese" }, { BreedID: 170, Type: 1, BreedName: "Peruvian Inca Orchid" }, { BreedID: 171, Type: 1, BreedName: "Petit Basset Griffon Vendeen" }, { BreedID: 172, Type: 1, BreedName: "Pharaoh Hound" }, { BreedID: 173, Type: 1, BreedName: "Pit Bull Terrier" }, { BreedID: 174, Type: 1, BreedName: "Plott Hound" }, { BreedID: 175, Type: 1, BreedName: "Podengo Portugueso" }, { BreedID: 176, Type: 1, BreedName: "Pointer" }, { BreedID: 177, Type: 1, BreedName: "Polish Lowland Sheepdog" }, { BreedID: 178, Type: 1, BreedName: "Pomeranian" }, { BreedID: 179, Type: 1, BreedName: "Poodle" }, { BreedID: 180, Type: 1, BreedName: "Portuguese Water Dog" }, { BreedID: 181, Type: 1, BreedName: "Presa Canario" }, { BreedID: 182, Type: 1, BreedName: "Pug" }, { BreedID: 183, Type: 1, BreedName: "Puli" }, { BreedID: 184, Type: 1, BreedName: "Pumi" }, { BreedID: 185, Type: 1, BreedName: "Rat Terrier" }, { BreedID: 186, Type: 1, BreedName: "Redbone Coonhound" }, { BreedID: 187, Type: 1, BreedName: "Retriever" }, { BreedID: 188, Type: 1, BreedName: "Rhodesian Ridgeback" }, { BreedID: 189, Type: 1, BreedName: "Rottweiler" }, { BreedID: 190, Type: 1, BreedName: "Saint Bernard" }, { BreedID: 191, Type: 1, BreedName: "Saluki" }, { BreedID: 192, Type: 1, BreedName: "Samoyed" }, { BreedID: 193, Type: 1, BreedName: "Sarplaninac" }, { BreedID: 194, Type: 1, BreedName: "Schipperke" }, { BreedID: 195, Type: 1, BreedName: "Schnauzer" }, { BreedID: 196, Type: 1, BreedName: "Scottish Deerhound" }, { BreedID: 197, Type: 1, BreedName: "Scottish Terrier Scottie" }, { BreedID: 198, Type: 1, BreedName: "Sealyham Terrier" }, { BreedID: 199, Type: 1, BreedName: "Setter" }, { BreedID: 200, Type: 1, BreedName: "Shar Pei" }, { BreedID: 201, Type: 1, BreedName: "Sheep Dog" }, { BreedID: 202, Type: 1, BreedName: "Shepherd" }, { BreedID: 203, Type: 1, BreedName: "Shetland Sheepdog Sheltie" }, { BreedID: 204, Type: 1, BreedName: "Shiba Inu" }, { BreedID: 205, Type: 1, BreedName: "Shih Tzu" }, { BreedID: 206, Type: 1, BreedName: "Siberian Husky" }, { BreedID: 207, Type: 1, BreedName: "Silky Terrier" }, { BreedID: 208, Type: 1, BreedName: "Skye Terrier" }, { BreedID: 209, Type: 1, BreedName: "Sloughi" }, { BreedID: 210, Type: 1, BreedName: "Smooth Fox Terrier" }, { BreedID: 211, Type: 1, BreedName: "South Russian Ovtcharka" }, { BreedID: 212, Type: 1, BreedName: "Spaniel" }, { BreedID: 213, Type: 1, BreedName: "Spitz" }, { BreedID: 214, Type: 1, BreedName: "Staffordshire Bull Terrier" }, { BreedID: 215, Type: 1, BreedName: "Standard Poodle" }, { BreedID: 216, Type: 1, BreedName: "Sussex Spaniel" }, { BreedID: 217, Type: 1, BreedName: "Swedish Vallhund" }, { BreedID: 218, Type: 1, BreedName: "Terrier" }, { BreedID: 219, Type: 1, BreedName: "Thai Ridgeback" }, { BreedID: 220, Type: 1, BreedName: "Tibetan Mastiff" }, { BreedID: 221, Type: 1, BreedName: "Tibetan Spaniel" }, { BreedID: 222, Type: 1, BreedName: "Tibetan Terrier" }, { BreedID: 223, Type: 1, BreedName: "Tosa Inu" }, { BreedID: 224, Type: 1, BreedName: "Toy Fox Terrier" }, { BreedID: 225, Type: 1, BreedName: "Treeing Walker Coonhound" }, { BreedID: 226, Type: 1, BreedName: "Vizsla" }, { BreedID: 227, Type: 1, BreedName: "Weimaraner" }, { BreedID: 228, Type: 1, BreedName: "Welsh Corgi" }, { BreedID: 229, Type: 1, BreedName: "Welsh Springer Spaniel" }, { BreedID: 230, Type: 1, BreedName: "Welsh Terrier" }, { BreedID: 231, Type: 1, BreedName: "West Highland White Terrier Westie" }, { BreedID: 232, Type: 1, BreedName: "Wheaten Terrier" }, { BreedID: 233, Type: 1, BreedName: "Whippet" }, { BreedID: 234, Type: 1, BreedName: "White German Shepherd" }, { BreedID: 235, Type: 1, BreedName: "Wire Fox Terrier" }, { BreedID: 236, Type: 1, BreedName: "Wire-haired Pointing Griffon" }, { BreedID: 237, Type: 1, BreedName: "Wirehaired Terrier" }, { BreedID: 238, Type: 1, BreedName: "Xoloitzcuintle/Mexican Hairless" }, { BreedID: 239, Type: 1, BreedName: "Yellow Labrador Retriever" }, { BreedID: 240, Type: 1, BreedName: "Yorkshire Terrier Yorkie" }, { BreedID: 307, Type: 1, BreedName: "Mixed Breed" }, { BreedID: 241, Type: 2, BreedName: "Abyssinian" }, { BreedID: 242, Type: 2, BreedName: "American Curl" }, { BreedID: 243, Type: 2, BreedName: "American Shorthair" }, { BreedID: 244, Type: 2, BreedName: "American Wirehair" }, { BreedID: 245, Type: 2, BreedName: "Applehead Siamese" }, { BreedID: 246, Type: 2, BreedName: "Balinese" }, { BreedID: 247, Type: 2, BreedName: "Bengal" }, { BreedID: 248, Type: 2, BreedName: "Birman" }, { BreedID: 249, Type: 2, BreedName: "Bobtail" }, { BreedID: 250, Type: 2, BreedName: "Bombay" }, { BreedID: 251, Type: 2, BreedName: "British Shorthair" }, { BreedID: 252, Type: 2, BreedName: "Burmese" }, { BreedID: 253, Type: 2, BreedName: "Burmilla" }, { BreedID: 254, Type: 2, BreedName: "Calico" }, { BreedID: 255, Type: 2, BreedName: "Canadian Hairless" }, { BreedID: 256, Type: 2, BreedName: "Chartreux" }, { BreedID: 257, Type: 2, BreedName: "Chausie" }, { BreedID: 258, Type: 2, BreedName: "Chinchilla" }, { BreedID: 259, Type: 2, BreedName: "Cornish Rex" }, { BreedID: 260, Type: 2, BreedName: "Cymric" }, { BreedID: 261, Type: 2, BreedName: "Devon Rex" }, { BreedID: 262, Type: 2, BreedName: "Dilute Calico" }, { BreedID: 263, Type: 2, BreedName: "Dilute Tortoiseshell" }, { BreedID: 264, Type: 2, BreedName: "Domestic Long Hair" }, { BreedID: 265, Type: 2, BreedName: "Domestic Medium Hair" }, { BreedID: 266, Type: 2, BreedName: "Domestic Short Hair" }, { BreedID: 267, Type: 2, BreedName: "Egyptian Mau" }, { BreedID: 268, Type: 2, BreedName: "Exotic Shorthair" }, { BreedID: 269, Type: 2, BreedName: "Extra-Toes Cat (Hemingway Polydactyl)" }, { BreedID: 270, Type: 2, BreedName: "Havana" }, { BreedID: 271, Type: 2, BreedName: "Himalayan" }, { BreedID: 272, Type: 2, BreedName: "Japanese Bobtail" }, { BreedID: 273, Type: 2, BreedName: "Javanese" }, { BreedID: 274, Type: 2, BreedName: "Korat" }, { BreedID: 275, Type: 2, BreedName: "LaPerm" }, { BreedID: 276, Type: 2, BreedName: "Maine Coon" }, { BreedID: 277, Type: 2, BreedName: "Manx" }, { BreedID: 278, Type: 2, BreedName: "Munchkin" }, { BreedID: 279, Type: 2, BreedName: "Nebelung" }, { BreedID: 280, Type: 2, BreedName: "Norwegian Forest Cat" }, { BreedID: 281, Type: 2, BreedName: "Ocicat" }, { BreedID: 282, Type: 2, BreedName: "Oriental Long Hair" }, { BreedID: 283, Type: 2, BreedName: "Oriental Short Hair" }, { BreedID: 284, Type: 2, BreedName: "Oriental Tabby" }, { BreedID: 285, Type: 2, BreedName: "Persian" }, { BreedID: 286, Type: 2, BreedName: "Pixie-Bob" }, { BreedID: 287, Type: 2, BreedName: "Ragamuffin" }, { BreedID: 288, Type: 2, BreedName: "Ragdoll" }, { BreedID: 289, Type: 2, BreedName: "Russian Blue" }, { BreedID: 290, Type: 2, BreedName: "Scottish Fold" }, { BreedID: 291, Type: 2, BreedName: "Selkirk Rex" }, { BreedID: 292, Type: 2, BreedName: "Siamese" }, { BreedID: 293, Type: 2, BreedName: "Siberian" }, { BreedID: 294, Type: 2, BreedName: "Silver" }, { BreedID: 295, Type: 2, BreedName: "Singapura" }, { BreedID: 296, Type: 2, BreedName: "Snowshoe" }, { BreedID: 297, Type: 2, BreedName: "Somali" }, { BreedID: 298, Type: 2, BreedName: "Sphynx (hairless cat)" }, { BreedID: 299, Type: 2, BreedName: "Tabby" }, { BreedID: 300, Type: 2, BreedName: "Tiger" }, { BreedID: 301, Type: 2, BreedName: "Tonkinese" }, { BreedID: 302, Type: 2, BreedName: "Torbie" }, { BreedID: 303, Type: 2, BreedName: "Tortoiseshell" }, { BreedID: 304, Type: 2, BreedName: "Turkish Angora" }, { BreedID: 305, Type: 2, BreedName: "Turkish Van" }, { BreedID: 306, Type: 2, BreedName: "Tuxedo" }], states: [{ StateID: 41336, StateName: "Johor" }, { StateID: 41325, StateName: "Kedah" }, { StateID: 41367, StateName: "Kelantan" }, { StateID: 41401, StateName: "Kuala Lumpur" }, { StateID: 41415, StateName: "Labuan" }, { StateID: 41324, StateName: "Melaka" }, { StateID: 41332, StateName: "Negeri Sembilan" }, { StateID: 41335, StateName: "Pahang" }, { StateID: 41330, StateName: "Perak" }, { StateID: 41380, StateName: "Perlis" }, { StateID: 41327, StateName: "Pulau Pinang" }, { StateID: 41345, StateName: "Sabah" }, { StateID: 41342, StateName: "Sarawak" }, { StateID: 41326, StateName: "Selangor" }, { StateID: 41361, StateName: "Terengganu" }], colors: [{ ColorID: 1, ColorName: "Black" }, { ColorID: 2, ColorName: "Brown" }, { ColorID: 3, ColorName: "Golden" }, { ColorID: 4, ColorName: "Yellow" }, { ColorID: 5, ColorName: "Cream" }, { ColorID: 6, ColorName: "Gray" }, { ColorID: 7, ColorName: "White" }] }, cost: { band_days: [0.5, 4, 19, 60, 150], band_labels: ["same day", "1-7 days", "8-30 days", "31-90 days", "100+ days"], max_runway_days: 180, daily_care_rm: { "1": 6, "2": 4 }, vaccination_rm: 50, deworming_rm: 15, sterilisation_rm: { "1": 180, "2": 120 }, treatment_rm: { "1": 0, "2": 150, "3": 600 }, sources: { daily_care: "[calc] RM100-240 per animal per month from published Malaysian shelter budgets (SPCA Kota Kinabalu, MDDB, Save The Strays)", sterilisation_vaccination: "[lit] SPCA Selangor clinic prices: spay/neuter cat RM120, dog RM180; vaccination RM50", deworming_treatment: "[assumption] deworming RM15, minor injury RM150, serious injury RM600", band4_days: "[assumption] band 4 is censored at 100 days; 150 used, sensitivity 100/180/270 reported" } }, metrics: { validation: "5-fold GroupKFold by RescuerID, out-of-fold", table: [{ model: "B0 constant prior", log_loss: 1.4654, QWK: 0, AUC_long: 0.4977, Brier_long: 0.2016 }, { model: "B1 species x age-band rule", log_loss: 1.4322, QWK: 0.1964, AUC_long: 0.6397, Brier_long: 0.1909 }, { model: "B2 logistic regression", log_loss: 1.382, QWK: 0.298, AUC_long: 0.725, Brier_long: 0.1775 }, { model: "M1 LightGBM (deployable)", log_loss: 1.3479, QWK: 0.388, AUC_long: 0.7703, Brier_long: 0.1636 }, { model: "R1 LightGBM + Google-API features (reference)", log_loss: 1.3425, QWK: 0.3931, AUC_long: 0.7754, Brier_long: 0.1626 }, { model: "N1 M1 + description TF-IDF score (nested)", log_loss: 1.3475, QWK: 0.3885, AUC_long: 0.7717, Brier_long: 0.1638 }], decision: [{ policy: "random", "precision@20%": 0.283, "share of all long-stay animals captured": 0.202, "lift vs random": 1.01, "capture 2.5%": null, "capture 97.5%": null }, { policy: "rule: adult dogs first", "precision@20%": 0.368, "share of all long-stay animals captured": 0.263, "lift vs random": 1.31, "capture 2.5%": null, "capture 97.5%": null }, { policy: "rule: oldest first", "precision@20%": 0.4, "share of all long-stay animals captured": 0.286, "lift vs random": 1.43, "capture 2.5%": 0.265, "capture 97.5%": 0.309 }, { policy: "B1 species x age table", "precision@20%": 0.41, "share of all long-stay animals captured": 0.293, "lift vs random": 1.46, "capture 2.5%": 0.272, "capture 97.5%": 0.317 }, { policy: "B2 logistic", "precision@20%": 0.511, "share of all long-stay animals captured": 0.365, "lift vs random": 1.83, "capture 2.5%": 0.334, "capture 97.5%": 0.392 }, { policy: "M1 LightGBM", "precision@20%": 0.591, "share of all long-stay animals captured": 0.422, "lift vs random": 2.11, "capture 2.5%": 0.395, "capture 97.5%": 0.453 }], calibration: [{ model: "B2 logistic", "reliability(lower=better)": 8e-4, "resolution(higher=better)": 0.0249, uncertainty: 0.2016, ECE: 0.0212 }, { model: "M1 LightGBM", "reliability(lower=better)": 2e-4, "resolution(higher=better)": 0.0375, uncertainty: 0.2016, ECE: 0.0115 }], subgroups: [{ dimension: "species", group: "cat", n: 6861, long_stay_rate: 0.26, mean_pred: 0.26, AUC_long: 0.767, Brier_long: 0.159 }, { dimension: "species", group: "dog", n: 8132, long_stay_rate: 0.297, mean_pred: 0.297, AUC_long: 0.772, Brier_long: 0.168 }, { dimension: "age", group: "3-12m", n: 6225, long_stay_rate: 0.336, mean_pred: 0.332, AUC_long: 0.729, Brier_long: 0.191 }, { dimension: "age", group: "<=2m", n: 5986, long_stay_rate: 0.167, mean_pred: 0.179, AUC_long: 0.768, Brier_long: 0.117 }, { dimension: "age", group: ">12m", n: 2782, long_stay_rate: 0.398, mean_pred: 0.382, AUC_long: 0.734, Brier_long: 0.202 }, { dimension: "rescuer size", group: "2-10", n: 5478, long_stay_rate: 0.279, mean_pred: 0.285, AUC_long: 0.736, Brier_long: 0.172 }, { dimension: "rescuer size", group: "1 listing", n: 3783, long_stay_rate: 0.437, mean_pred: 0.422, AUC_long: 0.719, Brier_long: 0.211 }, { dimension: "rescuer size", group: ">10", n: 5732, long_stay_rate: 0.177, mean_pred: 0.181, AUC_long: 0.764, Brier_long: 0.124 }, { dimension: "photos", group: "has photo", n: 14652, long_stay_rate: 0.272, mean_pred: 0.274, AUC_long: 0.766, Brier_long: 0.163 }, { dimension: "photos", group: "no photo", n: 341, long_stay_rate: 0.625, mean_pred: 0.555, AUC_long: 0.717, Brier_long: 0.207 }, { dimension: "fee", group: "fee > 0", n: 2330, long_stay_rate: 0.309, mean_pred: 0.295, AUC_long: 0.786, Brier_long: 0.168 }, { dimension: "fee", group: "free", n: 12663, long_stay_rate: 0.275, mean_pred: 0.277, AUC_long: 0.767, Brier_long: 0.163 }], abuse_synthetic: [{ "test scenario": "same distribution", "rule recall": 0.659, "rule FPR": 0.01, "model PR-AUC": 0.951, "model recall @block": 0.922, "model FPR @block": 5e-3, "model+rule recall": 0.924, "model+rule FPR": 0.014 }, { "test scenario": "slow-and-low", "rule recall": 0.815, "rule FPR": 0.01, "model PR-AUC": 0.99, "model recall @block": 0.99, "model FPR @block": 5e-3, "model+rule recall": 0.992, "model+rule FPR": 0.014 }, { "test scenario": "human-like dwell", "rule recall": 0.659, "rule FPR": 0.01, "model PR-AUC": 0.92, "model recall @block": 0.866, "model FPR @block": 5e-3, "model+rule recall": 0.87, "model+rule FPR": 0.014 }, { "test scenario": "high-amount", "rule recall": 0.659, "rule FPR": 0.01, "model PR-AUC": 0.738, "model recall @block": 0.645, "model FPR @block": 5e-3, "model+rule recall": 0.674, "model+rule FPR": 0.014 }], equity: [{ policy: "equal split", "share to true long-stay animals": 0.28, "share to animals adopted <= 30 days": 0.5, "max share of one rescuer": 0.034, "animals receiving any match": 1, "Gini across animals": 0 }, { policy: "longest wait first", "share to true long-stay animals": 0.619, "share to animals adopted <= 30 days": 0.313, "max share of one rescuer": 0.254, "animals receiving any match": 0.792, "Gini across animals": 0.857 }, { policy: "PawRunway (caps + floor)", "share to true long-stay animals": 0.439, "share to animals adopted <= 30 days": 0.429, "max share of one rescuer": 0.094, "animals receiving any match": 1, "Gini across animals": 0.554 }, { policy: "ablation: caps + floor with rule-table scores (no model)", "share to true long-stay animals": 0.388, "share to animals adopted <= 30 days": 0.451, "max share of one rescuer": 0.064, "animals receiving any match": 1, "Gini across animals": 0.441 }, { policy: "ablation: model ranking without caps/floor", "share to true long-stay animals": 0.619, "share to animals adopted <= 30 days": 0.313, "max share of one rescuer": 0.254, "animals receiving any match": 0.792, "Gini across animals": 0.857 }], gaming: [{ manipulation: "rescuer_listings x10", "median goal change RM": -50.01, "p90 goal change RM": 6.37, "median relative change": -0.09 }, { manipulation: "photos -> 0", "median goal change RM": 104.72, "p90 goal change RM": 364.2, "median relative change": 0.21 }, { manipulation: "description -> 0 words", "median goal change RM": 12.31, "p90 goal change RM": 71.04, "median relative change": 0.02 }, { manipulation: "claim not vaccinated/dewormed/sterilised", "median goal change RM": 14.23, "p90 goal change RM": 178.18, "median relative change": 0.03 }], state_shift: [{ "held-out state": "Selangor", n: 8714, AUC_long: 0.777, Brier_long: 0.157, "long-stay rate": 0.247, "mean predicted": 0.317 }, { "held-out state": "Kuala Lumpur", n: 3845, AUC_long: 0.772, Brier_long: 0.173, "long-stay rate": 0.31, "mean predicted": 0.337 }, { "held-out state": "Pulau Pinang", n: 843, AUC_long: 0.754, Brier_long: 0.191, "long-stay rate": 0.356, "mean predicted": 0.306 }], sensitivity_band4: [{ "band-4 days": 100, "median goal RM": 439, "p90 goal RM": 1284, "mean goal RM": 653 }, { "band-4 days": 150, "median goal RM": 501, "p90 goal RM": 1520, "mean goal RM": 771 }, { "band-4 days": 180, "median goal RM": 541, "p90 goal RM": 1637, "mean goal RM": 842 }, { "band-4 days": 270, "median goal RM": 671, "p90 goal RM": 2018, "mean goal RM": 1042 }], negative_results: [{ experiment: "Adoption: M1 deployable (no text)", metric: "QWK / AUC_long", value: "0.3880 / 0.7703" }, { experiment: "Adoption: M1 + nested description score", metric: "QWK / AUC_long", value: "0.3885 / 0.7717" }, { experiment: "Pawpularity: predict the mean", metric: "RMSE", value: "20.592" }, { experiment: "Pawpularity: ridge on 12 flags", metric: "RMSE", value: "20.595" }, { experiment: "Pawpularity: LightGBM on 12 flags", metric: "RMSE", value: "20.602" }], economics: [{ scenario: "conservative", hosting: "demo: Vercel Hobby, no ops staff", "gross RM/month (median)": 274.027, "gross RM/month (p10-p90)": "167-422", "payment fees RM": 18.689, "hosting+ops RM (inference RM0)": 0, "net to shelters RM": 255.147, "operating cost / gross": 0.068 }, { scenario: "conservative", hosting: "production: Cloudflare free + domain + 4h ops", "gross RM/month (median)": 274.027, "gross RM/month (p10-p90)": "167-422", "payment fees RM": 18.689, "hosting+ops RM (inference RM0)": 84.4, "net to shelters RM": 170.747, "operating cost / gross": 0.376 }, { scenario: "conservative", hosting: "production, paid tier (USD 20) + domain + 4h ops", "gross RM/month (median)": 274.027, "gross RM/month (p10-p90)": "167-422", "payment fees RM": 18.689, "hosting+ops RM (inference RM0)": 172.4, "net to shelters RM": 82.747, "operating cost / gross": 0.697 }, { scenario: "base", hosting: "demo: Vercel Hobby, no ops staff", "gross RM/month (median)": 2079.903, "gross RM/month (p10-p90)": "1412-2996", "payment fees RM": 28.593, "hosting+ops RM (inference RM0)": 0, "net to shelters RM": 2051.878, "operating cost / gross": 0.014 }, { scenario: "base", hosting: "production: Cloudflare free + domain + 4h ops", "gross RM/month (median)": 2079.903, "gross RM/month (p10-p90)": "1412-2996", "payment fees RM": 28.593, "hosting+ops RM (inference RM0)": 84.4, "net to shelters RM": 1967.478, "operating cost / gross": 0.054 }, { scenario: "base", hosting: "production, paid tier (USD 20) + domain + 4h ops", "gross RM/month (median)": 2079.903, "gross RM/month (p10-p90)": "1412-2996", "payment fees RM": 28.593, "hosting+ops RM (inference RM0)": 172.4, "net to shelters RM": 1879.478, "operating cost / gross": 0.097 }, { scenario: "optimistic", hosting: "demo: Vercel Hobby, no ops staff", "gross RM/month (median)": 14953.079, "gross RM/month (p10-p90)": "10760-20436", "payment fees RM": 0, "hosting+ops RM (inference RM0)": 0, "net to shelters RM": 14929.086, "operating cost / gross": 0 }, { scenario: "optimistic", hosting: "production: Cloudflare free + domain + 4h ops", "gross RM/month (median)": 14953.079, "gross RM/month (p10-p90)": "10760-20436", "payment fees RM": 0, "hosting+ops RM (inference RM0)": 84.4, "net to shelters RM": 14844.686, "operating cost / gross": 6e-3 }, { scenario: "optimistic", hosting: "production, paid tier (USD 20) + domain + 4h ops", "gross RM/month (median)": 14953.079, "gross RM/month (p10-p90)": "10760-20436", "payment fees RM": 0, "hosting+ops RM (inference RM0)": 172.4, "net to shelters RM": 14756.686, "operating cost / gross": 0.012 }], whatif: [{ tip: "photos -> at least 5", "profiles affected": 10326, "mean change in P(long stay)": -0.0297, "share where it helps": 0.9318 }, { tip: "vaccinated + dewormed", "profiles affected": 9359, "mean change in P(long stay)": 3e-3, "share where it helps": 0.3644 }, { tip: "adoption fee -> 0", "profiles affected": 2330, "mean change in P(long stay)": -0.0397, "share where it helps": 0.9541 }, { tip: "description -> at least 60 words", "profiles affected": 9378, "mean change in P(long stay)": -0.0294, "share where it helps": 0.8534 }, { tip: "add a video", "profiles affected": 14419, "mean change in P(long stay)": -52e-4, "share where it helps": 0.9275 }], parity_max_abs_diff: 31049057769294564e-26, n_rounds: 86, n_train: 14993 }, matching: { rescuer_cap: 0.25, fast_floor: 0.15, weight: "remaining_goal * p_long" }, fees: { wallet_pct: 0.015, fpx_flat_rm: 1.25, card_pct: 0.03, card_flat_rm: 1, route_threshold_rm: 100 }, usd_rm: 4.4 };

// src/model/abuse.ts
function abuseFeatures(s, minAmountRm) {
  const amount = Math.max(1, s.amount);
  const dwell = Math.max(0.5, s.dwell_s);
  return [
    s.attempts_10m_ip,
    s.cards_1h_device,
    Math.log(amount),
    amount <= minAmountRm ? 1 : 0,
    Math.min(1, Math.max(0, s.decline_ratio_1h)),
    Math.log(dwell),
    s.new_device ? 1 : 0,
    s.method_card ? 1 : 0
  ];
}
function scoreAbuse(model, s) {
  const x = abuseFeatures(s, model.rules.min_amount_rm);
  const contributions = x.map((v, i) => model.coef[i] * (v - model.mean[i]) / model.std[i]);
  const z = model.intercept + contributions.reduce((a, b) => a + b, 0);
  const score = 1 / (1 + Math.exp(-z));
  const ruleHits = [];
  if (s.attempts_10m_ip > model.rules.max_attempts_10m_ip) ruleHits.push("attempts");
  if (s.cards_1h_device > model.rules.max_cards_1h_device) ruleHits.push("cards");
  const decision = score >= model.block_threshold || ruleHits.length > 0 ? "block" : score >= model.review_threshold ? "review" : "allow";
  return { score, decision, x, contributions, ruleHits };
}
function abuseReasons(model, s, r) {
  const reasons = [];
  const { rules } = model;
  if (r.ruleHits.includes("attempts"))
    reasons.push(`${s.attempts_10m_ip} payment attempts from this network in 10 minutes (limit ${rules.max_attempts_10m_ip})`);
  if (r.ruleHits.includes("cards"))
    reasons.push(`${s.cards_1h_device} different cards on this device in 1 hour (limit ${rules.max_cards_1h_device})`);
  if (r.score >= model.block_threshold)
    reasons.push(`Risk score ${r.score.toFixed(2)} is above the block threshold ${model.block_threshold.toFixed(2)}`);
  else if (r.score >= model.review_threshold)
    reasons.push(`Risk score ${r.score.toFixed(2)} is above the review threshold ${model.review_threshold.toFixed(2)}; allowed and flagged for review`);
  const named = {
    attempts_10m_ip: `repeated attempts (${s.attempts_10m_ip} in 10 min)`,
    cards_1h_device: `several cards on one device (${s.cards_1h_device} in 1 h)`,
    log_amount: `small amount (RM${s.amount})`,
    is_min_amount: `minimum amount (RM${rules.min_amount_rm}), typical of card testing`,
    decline_ratio_1h: `high recent decline ratio (${Math.round(s.decline_ratio_1h * 100)}%)`,
    log_dwell_s: s.dwell_s < 8 ? `very fast checkout (${Math.round(s.dwell_s)} s on page)` : "shorter than usual time on page",
    new_device: "new device",
    method_card: "card payment"
  };
  if (r.decision !== "allow") {
    const top = r.contributions.map((c, i) => ({ c, name: model.features[i] })).filter((t) => t.c > 0.5).sort((a, b) => b.c - a.c).slice(0, 3).map((t) => named[t.name] ?? t.name);
    if (top.length) reasons.push(`Main risk signals: ${top.join(", ")}`);
  }
  if (reasons.length === 0) reasons.push(`Low risk (score ${r.score.toFixed(2)})`);
  return reasons;
}

// src/payments/fees.ts
var METHODS = ["fpx", "duitnow", "ewallet", "card"];
function isMethod(v) {
  return typeof v === "string" && METHODS.includes(v);
}
function gatewayFee(amount, method, fees) {
  const raw = method === "card" ? fees.card_pct * amount + fees.card_flat_rm : method === "fpx" ? fees.fpx_flat_rm : fees.wallet_pct * amount;
  return Math.round(raw * 100) / 100;
}
function recommendedMethod(amount, fees) {
  return amount < fees.route_threshold_rm ? "ewallet" : "fpx";
}
function quote(amount, method, fees) {
  const gatewayRm = gatewayFee(amount, method, fees);
  return {
    method,
    gatewayRm,
    netRm: Math.round((amount - gatewayRm) * 100) / 100,
    recommended: recommendedMethod(amount, fees)
  };
}

// server/checkout.ts
var API_VERSION = "pawrunway-checkout-1";
var ABUSE = abuse_model_default;
var FEES = meta_default.fees;
var MIN_AMOUNT = 5;
var MAX_AMOUNT = 5e3;
var TEN_MIN = 10 * 60 * 1e3;
var ONE_HOUR = 60 * 60 * 1e3;
var MAX_KEYS = 1e4;
var PET_ID = /^[a-z0-9][a-z0-9-]{2,63}$/i;
var TOKEN = /^[A-Za-z0-9_-]{6,128}$/;
var MAX_ELAPSED_MS = 36e5;
var SCENARIOS = ["auto", "success", "declined", "attack-demo"];
function validate(body) {
  if (typeof body !== "object" || body === null) return { ok: false, message: "Body must be a JSON object." };
  const b = body;
  if (typeof b.petId !== "string" || !PET_ID.test(b.petId)) return { ok: false, message: "petId is missing or malformed." };
  if (typeof b.amount !== "number" || !Number.isInteger(b.amount) || b.amount < MIN_AMOUNT || b.amount > MAX_AMOUNT)
    return { ok: false, message: `amount must be a whole number of ringgit between ${MIN_AMOUNT} and ${MAX_AMOUNT}.` };
  if (b.currency !== "MYR") return { ok: false, message: "currency must be 'MYR'." };
  if (!isMethod(b.method)) return { ok: false, message: "method must be one of 'fpx', 'duitnow', 'ewallet', 'card'." };
  if (b.recurring !== void 0 && typeof b.recurring !== "boolean") return { ok: false, message: "recurring must be a boolean." };
  const scenario = b.scenario ?? "auto";
  if (!SCENARIOS.includes(scenario))
    return { ok: false, message: "scenario must be 'auto', 'success', 'declined' or 'attack-demo'." };
  const c = b.client;
  if (typeof c !== "object" || c === null || typeof c.fingerprint !== "string" || !TOKEN.test(c.fingerprint))
    return { ok: false, message: "client.fingerprint is missing or malformed." };
  if (typeof c.elapsedMs !== "number" || !Number.isFinite(c.elapsedMs) || c.elapsedMs < 0 || c.elapsedMs > MAX_ELAPSED_MS)
    return { ok: false, message: `client.elapsedMs must be a number from 0 to ${MAX_ELAPSED_MS}.` };
  if (b.method === "card" && b.cardToken === void 0) return { ok: false, message: "cardToken is required for card payments." };
  if (b.cardToken !== void 0 && (typeof b.cardToken !== "string" || !TOKEN.test(b.cardToken)))
    return { ok: false, message: "cardToken is malformed." };
  return {
    ok: true,
    value: {
      petId: b.petId,
      amount: b.amount,
      currency: "MYR",
      method: b.method,
      recurring: b.recurring === true,
      scenario,
      client: { fingerprint: c.fingerprint, elapsedMs: c.elapsedMs },
      cardToken: b.cardToken
    }
  };
}
function touch(m, key, value) {
  m.delete(key);
  m.set(key, value);
  while (m.size > MAX_KEYS) m.delete(m.keys().next().value);
}
function ipKey(ip, input) {
  return input.scenario === "attack-demo" ? `${ip}|attack-demo` : ip;
}
var RateState = class {
  ipAttempts = /* @__PURE__ */ new Map();
  deviceAttempts = /* @__PURE__ */ new Map();
  deviceCards = /* @__PURE__ */ new Map();
  /** Signals for the current attempt (the attempt itself is counted). */
  signals(ip, input, now) {
    const ipList = (this.ipAttempts.get(ipKey(ip, input)) ?? []).filter((t) => now - t < TEN_MIN);
    const fp = input.client.fingerprint;
    const dev = (this.deviceAttempts.get(fp) ?? []).filter((a) => now - a.t < ONE_HOUR);
    const declineRatio = dev.length ? dev.filter((a) => a.declined).length / dev.length : 0;
    const newDevice = dev.length === 0;
    const cards = this.deviceCards.get(fp) ?? /* @__PURE__ */ new Map();
    for (const [tok, t] of cards) if (now - t >= ONE_HOUR) cards.delete(tok);
    if (input.method === "card" && input.cardToken) {
      cards.delete(input.cardToken);
      cards.set(input.cardToken, now);
    }
    touch(this.deviceCards, fp, cards);
    return {
      attempts_10m_ip: ipList.length + 1,
      cards_1h_device: Math.max(1, cards.size),
      amount: input.amount,
      decline_ratio_1h: declineRatio,
      dwell_s: input.client.elapsedMs / 1e3,
      new_device: newDevice,
      method_card: input.method === "card"
    };
  }
  record(ip, input, now, status) {
    const fp = input.client.fingerprint;
    const dev = (this.deviceAttempts.get(fp) ?? []).filter((a) => now - a.t < ONE_HOUR);
    dev.push({ t: now, declined: status === "declined" });
    touch(this.deviceAttempts, fp, dev);
    if (input.method === "card" || status !== "approved") {
      const key = ipKey(ip, input);
      const ipList = (this.ipAttempts.get(key) ?? []).filter((t) => now - t < TEN_MIN);
      ipList.push(now);
      touch(this.ipAttempts, key, ipList);
    }
  }
};
function receiptId() {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return "SIM-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function processCheckout(state, ip, input, now) {
  const signals = state.signals(ip, input, now);
  const result = scoreAbuse(ABUSE, signals);
  const reasons = abuseReasons(ABUSE, signals, result);
  const q = quote(input.amount, input.method, FEES);
  let status;
  if (result.decision === "block") status = "blocked";
  else if (input.scenario === "declined") {
    status = "declined";
    reasons.unshift("Simulated bank decline (demo outcome selector)");
  } else status = "approved";
  state.record(ip, input, now, status);
  return {
    status,
    receiptId: receiptId(),
    review: result.decision === "review",
    risk: { score: Math.round(result.score * 1e4) / 1e4, reasons },
    fees: { gateway_rm: q.gatewayRm, net_rm: status === "approved" ? q.netRm : 0, route: q.recommended },
    synthetic: true
  };
}
function clientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim();
  const real = req.headers["x-real-ip"];
  return first || (Array.isArray(real) ? real[0] : real) || req.socket?.remoteAddress || "unknown";
}
async function readBody(req) {
  if (req.body !== void 0) return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  if (!req[Symbol.asyncIterator]) return void 0;
  let text = "";
  for await (const chunk of req) {
    text += typeof chunk === "string" ? chunk : new TextDecoder().decode(chunk);
    if (text.length > 1e4) throw new Error("body too large");
  }
  return text ? JSON.parse(text) : void 0;
}
function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}
function createHandler(state = new RateState(), clock = Date.now) {
  return async function handler(req, res) {
    if (req.method === "GET") return send(res, 200, { ok: true, version: API_VERSION, simulated: true });
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { error: "Method not allowed." });
    }
    const ct = req.headers["content-type"];
    if (!(Array.isArray(ct) ? ct[0] : ct)?.toLowerCase().startsWith("application/json"))
      return send(res, 415, { error: "Content-Type must be application/json." });
    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { error: "Body must be valid JSON." });
    }
    const v = validate(body);
    if (!v.ok) return send(res, 400, { error: v.message });
    return send(res, 200, processCheckout(state, clientIp(req), v.value, clock()));
  };
}
var checkout_default = createHandler();
export {
  API_VERSION,
  RateState,
  createHandler,
  checkout_default as default,
  processCheckout,
  validate
};
