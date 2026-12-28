import type { ServiceId, Text } from './services'
const x = (en: string, id: string): Text => ({ en, id })

/** Services with a page that shows how they work. The pages themselves are in `features/how`. */
export const explained: Partial<Record<ServiceId | 'full-check', string>> = { 'face-matching': '/how/face-matching', 'face-search-inhouse': '/how/face-search', 'spoof-detection': '/how/spoof-detection' }

/** On every one of these pages. */
export const common = { steps: x('Steps', 'Langkah'), go: x('Step {n}: {title}', 'Langkah {n}: {title}') }

/** Everything the page about face matching says. {n} and the like are filled in there, with measured numbers. */
export const matching = {
  title: x('How face matching works', 'Cara kerja pencocokan wajah'),
  lead: x('Two photos go in, one score comes out. This is what happens in between.', 'Dua foto masuk, satu skor keluar. Inilah yang terjadi di antaranya.'),
  real: x('The people are invented, the numbers are measured. They come from an open ArcFace model, not from Bishop’s own engine.', 'Orangnya rekaan, angkanya hasil pengukuran. Angka itu berasal dari model ArcFace terbuka, bukan dari mesin Bishop sendiri.'),

  ask: x('Is this the same person?', 'Apakah ini orang yang sama?'),
  ask1: x('On the left is an ID photo. On the right is another day: other clothes, other light, a turned head and a tilted phone.', 'Di kiri ada pasfoto. Di kanan hari lain: baju lain, cahaya lain, kepala menoleh, dan ponsel yang miring.'),
  ask2: x('Comparing the photos dot by dot wouldn’t help. Hardly any of the dots match.', 'Membandingkan foto titik demi titik tidak akan membantu. Hampir tidak ada titik yang sama.'),

  straight: x('Find the face and straighten it', 'Temukan wajah lalu luruskan'),
  straight1: x('Five points mark the eyes, the nose and the corners of the mouth.', 'Lima titik menandai kedua mata, hidung, dan kedua sudut mulut.'),
  straight2: x('The photo is turned, resized and cropped until those points are as close as they can be to five fixed places. Now both faces are the same size and in the same position.', 'Foto diputar, diubah ukurannya, dan dipotong sampai kelima titik itu sedekat mungkin dengan lima tempat yang tetap. Kini kedua wajah sama besar dan sama letaknya.'),

  numbers: x('Turn it into 512 numbers', 'Ubah menjadi 512 angka'),
  numbers1: x('The model reads the small picture and describes the face with 512 numbers. Such a list is called an embedding. Here each number is shown as a digit from 0 to 9.', 'Model membaca gambar kecil itu dan menggambarkan wajah dengan 512 angka. Daftar seperti ini disebut embedding. Di sini setiap angka ditampilkan sebagai digit dari 0 sampai 9.'),
  numbers2: x('No number stands for the nose or the eyes. Only the whole list means something.', 'Tidak ada angka yang mewakili hidung atau mata. Hanya seluruh daftar yang punya arti.'),
  numbers3: x('The list still belongs to a person, so it needs the same care as the photo.', 'Daftar ini tetap milik seseorang, jadi harus dijaga sebaik fotonya.'),

  arrows: x('Compare directions', 'Bandingkan arahnya'),
  arrows1: x('Think of each list as an arrow. Two photos of the same person point in nearly the same direction.', 'Bayangkan setiap daftar sebagai anak panah. Dua foto orang yang sama menunjuk ke arah yang hampir sama.'),
  arrows2: x('The smaller the angle, the higher the score. 1 is exactly the same direction. 0 is a right angle, with nothing in common.', 'Makin kecil sudutnya, makin tinggi skornya. 1 berarti arahnya persis sama. 0 berarti siku-siku, tanpa kesamaan.'),
  whose: x('The second photo shows', 'Foto kedua menampilkan'), same: x('Same person', 'Orang yang sama'), someone: x('Someone else', 'Orang lain'),
  angle: x('Angle between the arrows', 'Sudut antara kedua anak panah'), angleHint: x('You can also drag the arrow in the picture.', 'Anda juga bisa menarik anak panah di gambar.'),
  angleSame: x('Measured: {angle}°, so the score is {score}.', 'Terukur: {angle}°, jadi skornya {score}.'),
  angleOther: x('Measured: {angle}°, so the score is {score}. Of the 30 photos of other people, this one comes closest.', 'Terukur: {angle}°, jadi skornya {score}. Dari 30 foto orang lain, foto ini yang paling dekat.'),
  angleFree: x('{angle}° gives a score of {score}.', '{angle}° menghasilkan skor {score}.'),

  ball: x('Everyone gets a place', 'Setiap orang punya tempat'),
  ball1: x('Here are 36 photos of six people. The model has never met any of them, yet photos of the same person end up close together.', 'Ini 36 foto dari enam orang. Model belum pernah bertemu mereka, tetapi foto orang yang sama tetap berdekatan.'),
  ball2: x('The real lists have 512 directions and a ball has only three, so the distances here are only roughly right.', 'Daftar aslinya punya 512 arah, sedangkan bola hanya tiga, jadi jarak di sini hanya kira-kira.'),
  ballHint: x('Drag the ball to turn it.', 'Tarik bola untuk memutarnya.'),

  training: x('How the model learned that', 'Cara model belajar'),
  training1: x('At first, a model puts photos anywhere. In training, it’s told who is in each photo, and every photo is pulled toward its own person. This model learned from {photos} million photos of {people} people.', 'Awalnya model menempatkan foto di mana saja. Saat dilatih, model diberi tahu siapa yang ada di setiap foto, lalu setiap foto ditarik ke arah orangnya. Model ini belajar dari {photos} juta foto milik {people} orang.'),
  training2: x('ArcFace adds one rule: being closest to the right person isn’t enough, it has to be by a clear margin. That leaves space between people, also for those the model has never seen.', 'ArcFace menambahkan satu aturan: paling dekat dengan orang yang benar saja tidak cukup, selisihnya harus jelas. Dengan begitu ada ruang di antara orang-orang, juga untuk yang belum pernah dilihat model.'),
  margin: x('Train', 'Latih'), withIt: x('With the margin', 'Dengan selisih'), without: x('Without it', 'Tanpa selisih'), again: x('Train again', 'Ulangi'),
  after: x('After training, every photo is at least {n}° closer to its own person than to anyone else.', 'Setelah pelatihan, setiap foto setidaknya {n}° lebih dekat ke orangnya sendiri daripada ke orang lain.'),
  simple: x('This is a small calculation with three numbers for each photo. Blue digits are inside their own circle, orange ones aren’t yet.', 'Ini perhitungan kecil dengan tiga angka untuk setiap foto. Digit biru sudah berada di dalam lingkarannya, yang jingga belum.'),

  line: x('Now draw the line', 'Sekarang tentukan batasnya'),
  line1: x('A score isn’t an answer yet. Someone has to decide which score is high enough to say “the same person”. Move the bishop to set the line, and select a photo to compare all the others with it.', 'Skor belum menjadi jawaban. Harus ada yang menentukan skor berapa yang cukup tinggi untuk disebut “orang yang sama”. Geser bidak untuk menentukan batasnya, dan pilih foto untuk dibandingkan dengan semua foto lain.'),
  compared: x('Compared with this photo', 'Dibandingkan dengan foto ini'), threshold: x('The line', 'Batas'), score: x('Score', 'Skor'),
  photoIs: x('Person {who}, photo {n}', 'Orang {who}, foto {n}'), photoScore: x('Person {who}, photo {n}, score {score}. Compare the others with this photo.', 'Orang {who}, foto {n}, skor {score}. Bandingkan yang lain dengan foto ini.'),
  inSame: x('{n} of {all} photos of the same person are recognized', '{n} dari {all} foto orang yang sama dikenali'),
  inOther: x('{n} of {all} photos of other people get in as well', '{n} dari {all} foto orang lain ikut lolos'),
  tooHigh: x('The line is too high: photos of the right person are turned away.', 'Batasnya terlalu tinggi: foto orang yang benar ditolak.'),
  tooLow: x('The line is too low: strangers get in.', 'Batasnya terlalu rendah: orang asing ikut lolos.'),
  fine: x('No mistakes with this photo. For all 36 photos, any line from {from} to {to} works.', 'Tidak ada kesalahan untuk foto ini. Untuk ke-36 foto, setiap batas dari {from} sampai {to} berhasil.'),
  fineHere: x('No mistakes with this photo, but with some of the others there are.', 'Tidak ada kesalahan untuk foto ini, tetapi ada untuk beberapa foto lain.'),

  limits: x('What a score can’t tell you', 'Yang tidak bisa dijawab oleh skor'),
  alike: x('Look-alikes', 'Orang yang mirip'),
  alike1: x('These are two different people, and still they score {n}. That’s more than some photos of the same person get. So make sure in another way before you act on a match.', 'Ini dua orang yang berbeda, tetapi skornya {n}. Itu lebih tinggi daripada skor beberapa foto orang yang sama. Jadi, pastikan dengan cara lain sebelum bertindak atas hasil yang cocok.'),
  screen: x('A photo of a photo', 'Foto dari sebuah foto'),
  screen1: x('The picture on the phone scores {n} against the ID photo. The score says whose face it is, not whether that person is really there. Spoof detection is for that.', 'Gambar di ponsel mendapat skor {n} terhadap pasfotonya. Skor menunjukkan wajah siapa itu, bukan apakah orangnya benar-benar hadir. Untuk itu ada deteksi pemalsuan wajah.'),
  scale: x('Another model’s scale', 'Skala model lain'),
  scale1: x('Every model has a scale of its own, so the scores on this page don’t carry over. In Bishop, 0.70 or more means it’s likely the same person, and from 0.40 it’s unclear.', 'Setiap model punya skalanya sendiri, jadi skor di halaman ini tidak berlaku di tempat lain. Di Bishop, 0,70 atau lebih berarti kemungkinan orang yang sama, dan mulai 0,40 hasilnya belum jelas.'),
  howToRead: x('How to read a result', 'Cara membaca hasil'),
}

/** Everything the page about face search says. */
export const searching = {
  title: x('How face search works', 'Cara kerja pencarian wajah'),
  lead: x('One photo goes in, and out come the people on file it could be.', 'Satu foto masuk, dan keluarlah orang terdaftar yang mungkin cocok.'),
  real: x('The people are invented, the scores are measured. They come from an open ArcFace model, not from Bishop’s own engine.', 'Orangnya rekaan, skornya hasil pengukuran. Skor itu berasal dari model ArcFace terbuka, bukan dari mesin Bishop sendiri.'),

  ask: x('Who is this?', 'Siapa ini?'),
  ask1: x('Face matching compares two photos. Face search has only one, and asks who it could be among everyone on file.', 'Pencocokan wajah membandingkan dua foto. Pencarian wajah hanya punya satu foto, dan mencari siapa orangnya di antara semua yang terdaftar.'),
  ask2: x('On the right are 96 people on file, each with an ID photo. The person on the left is one of them, on another day.', 'Di kanan ada 96 orang terdaftar, masing-masing dengan pasfoto. Orang di kiri adalah salah satunya, pada hari lain.'),

  file: x('Everyone on file is a list', 'Setiap orang terdaftar adalah daftar angka'),
  file1: x('When someone is enrolled, their photo is turned into a list of 512 numbers and saved with their name. The search only uses these lists.', 'Saat seseorang didaftarkan, fotonya diubah menjadi daftar berisi 512 angka dan disimpan bersama namanya. Pencarian hanya memakai daftar ini.'),
  file2: x('Several photos of someone can be averaged into one list. In 30 searches here, five photos instead of one raised the right person’s score from {one} to {five} on average.', 'Beberapa foto seseorang dapat dirata-ratakan menjadi satu daftar. Dalam 30 pencarian di sini, lima foto alih-alih satu menaikkan skor orang yang benar dari {one} menjadi {five} rata-rata.'),

  asked: x('The photo becomes a list too', 'Fotonya juga menjadi daftar angka'),
  asked1: x('The face is found, straightened and cropped. A quality check and a live-person check can stop a photo here, before anything is searched.', 'Wajah ditemukan, diluruskan, lalu dipotong. Pemeriksaan kualitas dan pemeriksaan keaslian dapat menghentikan foto di sini, sebelum ada yang dicari.'),
  asked2: x('Then the model turns it into 512 numbers. It has to be the same model that made the lists on file.', 'Lalu model mengubahnya menjadi 512 angka. Modelnya harus sama dengan yang membuat daftar orang terdaftar.'),

  compare: x('Compare it with everyone', 'Bandingkan dengan semua orang'),
  compare1: x('The photo is in the middle now. The higher someone’s score, the closer they stand.', 'Sekarang fotonya ada di tengah. Semakin tinggi skor seseorang, semakin dekat posisinya.'),
  compare2: x('Only the distance counts. The direction means nothing here.', 'Hanya jaraknya yang berarti. Arahnya tidak berarti apa-apa di sini.'),
  who: x('Look for', 'Cari'), person: x('Person {n}', 'Orang {n}'),
  first: x('The right person comes first with {a}. The next closest gets {b}.', 'Orang yang benar ada di urutan pertama dengan {a}. Yang terdekat berikutnya mendapat {b}.'),

  many: x('Skip almost everyone', 'Lewati hampir semua orang'),
  many1: x('Comparing with everyone works for a short list. With a million people and many searches at once, it’s too much work.', 'Membandingkan dengan semua orang cocok untuk daftar yang pendek. Dengan sejuta orang dan banyak pencarian sekaligus, itu terlalu berat.'),
  many2: x('So every list gets links to a few others nearby. A search follows the links that bring it closer, and never sees the rest.', 'Karena itu, setiap daftar diberi tautan ke beberapa daftar lain di dekatnya. Pencarian mengikuti tautan yang membuatnya lebih dekat, dan tidak pernah melihat sisanya.'),
  looked: x('It looked at {n} of {all} dots.', '{n} dari {all} titik dilihat.'), elsewhere: x('Search somewhere else', 'Cari di tempat lain'),
  many3: x('Every dot is a list. This is one common way, on a flat map. With 300,000 dots it would look at about 46. In 512 directions it’s more, but still a tiny part, and now and then it misses the closest one.', 'Setiap titik adalah satu daftar. Ini salah satu cara yang umum, pada peta datar. Dengan 300.000 titik, sekitar 46 yang dilihat. Dalam 512 arah jumlahnya lebih banyak, tetapi tetap sebagian kecil, dan kadang yang terdekat terlewat.'),

  few: x('Candidates, not an answer', 'Kandidat, bukan jawaban'),
  few1: x('Someone is always the closest, even when the person isn’t on file at all. That’s what the cutoff is for: only scores above it count. Here it’s {cutoff}.', 'Selalu ada yang paling dekat, juga saat orangnya sama sekali tidak terdaftar. Untuk itulah ada batas: hanya skor di atasnya yang dihitung. Di sini batasnya {cutoff}.'),
  known: x('Is this person on file?', 'Apakah orang ini terdaftar?'), isOn: x('On file', 'Terdaftar'), isOff: x('Not on file', 'Tidak terdaftar'),
  right: x('One person is above the cutoff, and it’s the right one.', 'Satu orang berada di atas batas, dan itu orang yang benar.'),
  both: x('Two people are above the cutoff. The right one is first, but only a person can tell.', 'Dua orang berada di atas batas. Yang benar ada di urutan pertama, tetapi hanya manusia yang bisa memastikannya.'),
  nobody: x('Nobody is above the cutoff, as it should be. The closest gets {b}.', 'Tidak ada yang di atas batas, dan memang seharusnya begitu. Yang terdekat mendapat {b}.'),
  wrong: x('Someone else is above the cutoff with {b}. That’s the wrong person.', 'Orang lain berada di atas batas dengan {b}. Itu orang yang salah.'),
  few2: x('Try all six people with “Not on file”. One of them gets a wrong name.', 'Coba keenam orang dengan “Tidak terdaftar”. Salah satunya mendapat nama yang salah.'),
  cutoff: x('Cutoff', 'Batas'), photo: x('Another day', 'Hari lain'), onFile: x('96 people on file', '96 orang terdaftar'), numbers: x('512 numbers', '512 angka'), seen: x('Looked at {n} of {all}', '{n} dari {all} dilihat'),

  size: x('The longer the list, the more mistakes', 'Semakin panjang daftarnya, semakin banyak kesalahan'),
  size1: x('Everyone on file is one more chance to mix two people up. None of the 90 people below is on file. Those with a ring would get someone else’s name anyway.', 'Setiap orang terdaftar adalah satu peluang lagi untuk tertukar. Tidak satu pun dari 90 orang di bawah ini terdaftar. Yang berbingkai tetap akan mendapat nama orang lain.'),
  size2: x('A stricter cutoff helps, but it also misses more people who are on file. A shorter list has no such price, so search in one category instead of everywhere.', 'Batas yang lebih ketat membantu, tetapi lebih banyak orang terdaftar yang terlewat. Daftar yang lebih pendek tidak punya kerugian itu, jadi carilah dalam satu kategori, bukan di semuanya.'),
  mix: x('How often the model mixes up two strangers', 'Seberapa sering model menukar dua orang yang berbeda'), often: x('1 in 10,000', '1 dari 10 ribu'), seldom: x('1 in 1 million', '1 dari 1 juta'), rarely: x('1 in 100 million', '1 dari 100 juta'), people: x('People on file', 'Orang terdaftar'),
  get: x('{n} of {all} would get a wrong name', '{n} dari {all} akan mendapat nama yang salah'),
  size3: x('This is calculated, as if all pairs were equally risky. Look-alikes and relatives are riskier.', 'Ini hasil perhitungan, seolah-olah risiko semua pasangan sama. Orang yang mirip dan kerabat lebih berisiko.'),

  limits: x('What a search can’t tell you', 'Yang tidak dapat diketahui dari pencarian'),
  absent: x('“Not found” isn’t “unknown”', '“Tidak ditemukan” bukan berarti “tidak dikenal”'),
  absent1: x('It only means that nobody in this list scored high enough. The person may be in another category, or on file with an old or poor photo.', 'Artinya hanya tidak ada orang dalam daftar ini yang skornya cukup tinggi. Orangnya mungkin ada di kategori lain, atau terdaftar dengan foto lama atau buruk.'),
  alike: x('First isn’t always right', 'Yang pertama belum tentu benar'),
  alike1: x('These two are different people on file, and still they score {n}. Look at the photos yourself before you act on a name.', 'Kedua orang terdaftar ini berbeda, tetapi skornya {n}. Lihat sendiri fotonya sebelum bertindak berdasarkan sebuah nama.'),
  model: x('A new model starts from zero', 'Model baru mulai dari nol'),
  model1: x('Lists from two models can’t be compared. When the model is replaced, every photo on file has to be turned into a new list.', 'Daftar dari dua model tidak dapat dibandingkan. Saat model diganti, setiap foto terdaftar harus diubah lagi menjadi daftar baru.'),
}

/** Everything the page about spoof detection says. */
export const spoofing = {
  title: x('How spoof detection works', 'Cara kerja deteksi pemalsuan wajah'),
  lead: x('It tells a person in front of the camera from a copy held up to it.', 'Membedakan orang di depan kamera dari salinan yang ditunjukkan ke kamera.'),
  real: x('The people are invented, the numbers are measured with DINOv2, an open model by Meta AI. Bishop’s own spoof engine builds on it too, but it learned from other photos.', 'Orangnya rekaan, angkanya hasil pengukuran dengan DINOv2, model terbuka dari Meta AI. Mesin deteksi pemalsuan Bishop juga dibangun di atasnya, tetapi belajar dari foto lain.'),

  ask: x('Is someone really there?', 'Benarkah ada orangnya?'),
  ask1: x('Both photos match this person’s ID photo almost equally well. But only the left one was taken with the person in front of the camera. The right one shows a phone.', 'Kedua foto hampir sama cocoknya dengan pasfoto orang ini. Namun hanya foto kiri yang diambil saat orangnya ada di depan kamera. Foto kanan menampilkan sebuah ponsel.'),
  ask2: x('Face matching compares faces, and the face is the same. So another model has to look at everything else.', 'Pencocokan wajah membandingkan wajah, dan wajahnya sama. Karena itu, model lain harus melihat semua yang lain.'),
  toId: x('Match with the ID photo: {n}', 'Kecocokan dengan pasfoto: {n}'),

  squares: x('Cut into squares', 'Dipotong menjadi kotak'),
  squares1: x('The photo is cut into {n} squares of 14 by 14 dots. The model turns each of them into a list of 384 numbers.', 'Foto dipotong menjadi {n} kotak berukuran 14 kali 14 titik. Model mengubah masing-masing menjadi daftar berisi 384 angka.'),
  squares2: x('Then every square looks at all the others and corrects its own list, twelve times in a row. That’s how a dark square finds out whether it’s hair or the edge of a phone.', 'Lalu setiap kotak melihat semua kotak lain dan memperbaiki daftarnya sendiri, dua belas kali berturut-turut. Dengan begitu, sebuah kotak gelap tahu apakah ia rambut atau tepi ponsel.'),

  colors: x('Similar things get similar lists', 'Hal yang mirip mendapat daftar yang mirip'),
  colors1: x('Here every list is shown as a color. The more alike two lists are, the closer their colors, in both photos.', 'Di sini setiap daftar ditampilkan sebagai warna. Semakin mirip dua daftar, semakin dekat warnanya, di kedua foto.'),
  colors2: x('Nobody told the model what a face, a hand or a phone is. DINOv2 worked it out by itself, from 142 million pictures without any labels.', 'Tidak ada yang memberi tahu model apa itu wajah, tangan, atau ponsel. DINOv2 mempelajarinya sendiri dari 142 juta gambar tanpa label.'),

  pick: x('Pick a square', 'Pilih satu kotak'),
  pick1: x('Move over the photos. Only what the model finds similar to the square with the orange frame stays visible, in both.', 'Gerakkan kursor di atas foto. Hanya yang dianggap model mirip dengan kotak berbingkai oranye yang tetap terlihat, di kedua foto.'),
  spots: x('Or go to', 'Atau pilih'), glasses: x('Glasses', 'Kacamata'), hair: x('Hair', 'Rambut'), hand: x('Hand', 'Tangan'), phone: x('Phone', 'Ponsel'), room: x('Room', 'Ruangan'),
  similar: x('{n} of {all} squares are similar.', '{n} dari {all} kotak mirip.'),

  learn: x('A small add-on learns the difference', 'Tambahan kecil mempelajari bedanya'),
  learn1: x('DINOv2 only describes. What’s live and what’s a copy has to be learned from examples: here from five people, with 30 live photos and 30 copies.', 'DINOv2 hanya mendeskripsikan. Mana yang sungguhan dan mana yang salinan harus dipelajari dari contoh: di sini dari lima orang, dengan 30 foto langsung dan 30 salinan.'),
  learn2: x('The frame shows what each photo really is: blue is live, orange is a copy. The highlighted row is someone the add-on has never seen.', 'Bingkai menunjukkan foto itu sebenarnya apa: biru berarti langsung, oranye berarti salinan. Baris yang disorot adalah orang yang belum pernah dilihat.'),
  learnedAll: x('All {all} new photos are on the right side.', 'Semua {all} foto baru berada di sisi yang benar.'), learned: x('{n} of the {all} new photos are on the right side.', '{n} dari {all} foto baru berada di sisi yang benar.'), learning: x('Learning …', 'Belajar …'), again: x('Again', 'Ulangi'),
  learn3: x('This really happens in your browser, right now. An engine for daily use learns from many thousands of photos.', 'Ini benar-benar terjadi di browser Anda, sekarang. Mesin untuk pemakaian sehari-hari belajar dari ribuan foto.'),

  vote: x('Every square has a say', 'Setiap kotak ikut bersuara'),
  vote1: x('Blue digits say live, orange ones say copy, and the higher the digit, the surer the square. The edge of a phone, the border of the paper and the hand that holds them give it away. The answer is the average of all squares.', 'Angka biru berarti sungguhan, angka oranye berarti salinan, dan semakin tinggi angkanya, semakin yakin kotak itu. Tepi ponsel, pinggir kertas, dan tangan yang memegangnya membongkar salinan. Jawabannya adalah rata-rata semua kotak.'),
  which: x('Photo', 'Foto'), result: x('Chance that it’s a copy: {n}', 'Peluang ini salinan: {n}'),
  vote2: x('Bishop’s default engine asks twice: first about copies of any kind, then about 3D masks. The cutoff is 0.5 both times.', 'Mesin bawaan Bishop bertanya dua kali: pertama tentang salinan jenis apa pun, lalu tentang topeng 3D. Batasnya 0,5 untuk keduanya.'),
  cutoff: x('Cutoff', 'Batas'), isLive: x('Live', 'Sungguhan'), isCopy: x('Copy', 'Salinan'), newOne: x('The highlighted row is new to the add-on', 'Baris yang disorot baru bagi tambahan ini'),
  names: [x('Live', 'Langsung'), x('On a phone', 'Di ponsel'), x('In print', 'Dicetak'), x('On a laptop', 'Di laptop'), x('On a tablet', 'Di tablet'), x('Paper mask', 'Topeng kertas'), x('Screen, close up', 'Layar dari dekat')],

  unseen: x('It only knows what it has seen', 'Model hanya mengenal yang pernah dilihatnya'),
  unseen1: x('Switch off a kind of copy, and the add-on learns again without it. Photos with a ring are mistakes: copies that slip through, or live people who are turned away.', 'Matikan satu jenis salinan, dan tambahan ini belajar lagi tanpanya. Foto berbingkai adalah kesalahan: salinan yang lolos, atau orang sungguhan yang ditolak.'),
  unseen2: x('Attackers don’t stand still. So an engine needs fresh examples whenever a new kind of copy turns up.', 'Cara menipu terus berkembang. Karena itu, mesin perlu contoh baru setiap kali muncul jenis salinan baru.'),
  learnsFrom: x('Learns from', 'Belajar dari'), tally: x('{a} of {n} copies caught, {b} of {m} live people let in', '{a} dari {n} salinan tertangkap, {b} dari {m} orang sungguhan diterima'),
  fair: x('Every person is judged by an add-on that learned from the other five. With simple measurements such as color and sharpness instead of DINOv2, it gets {n} of {all} right.', 'Setiap orang dinilai oleh tambahan yang belajar dari lima orang lainnya. Dengan ukuran sederhana seperti warna dan ketajaman, bukan DINOv2, hanya {n} dari {all} yang benar.'),
  live36: x('Live people', 'Orang sungguhan'),

  limits: x('What a live photo doesn’t tell you', 'Yang tidak dikatakan oleh foto langsung'),
  who: x('Live isn’t the same as right', 'Sungguhan belum tentu orang yang benar'),
  who1: x('It only means that someone is there. Whether it’s the right person is a question for face matching. The full check asks both.', 'Artinya hanya ada seseorang di sana. Apakah orangnya benar adalah urusan pencocokan wajah. Pemeriksaan lengkap menanyakan keduanya.'),
  inject: x('A fake that never meets a camera', 'Pemalsuan yang tidak melewati kamera'),
  inject1: x('Someone can feed a made-up picture straight into an app. Then there’s no screen and no paper to notice. That takes another check, for manipulated media.', 'Seseorang bisa memasukkan gambar rekaan langsung ke aplikasi. Maka tidak ada layar atau kertas yang bisa dikenali. Untuk itu perlu pemeriksaan lain, yaitu media hasil manipulasi.'),
  poor: x('Poor photos make it guess', 'Foto buruk membuatnya menebak'),
  poor1: x('In very dark photos, 4 of 6 live people were taken for a copy here. With blur, 3 of 6 screens slipped through instead of 1. Check the quality first, and take a new photo if it’s poor.', 'Pada foto yang sangat gelap, 4 dari 6 orang sungguhan dianggap salinan di sini. Pada foto buram, 3 dari 6 layar lolos, bukan 1. Periksa kualitasnya dulu, dan ambil foto baru jika buruk.'),
}
