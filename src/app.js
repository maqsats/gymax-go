"use strict";
/* ---------- videos: short clips or a link that starts at the exact second ---------- */
/* href = app link, opened directly (the site is a normal page, so iOS hands it to the app):
   youtube:// (the user's own player registers it), instagram://media?id= (numeric id decoded from the reel code),
   tg://resolve. web = browser fallback. */
const IG_ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const igId = code => { let n = 0n; for (const ch of code) n = n * 64n + BigInt(IG_ABC.indexOf(ch)); return n.toString(); };
const IG = (code, sec) => ({ k: "ig", tag: "IG", href: "instagram://media?id=" + igId(code), web: "https://www.instagram.com/reel/" + code + "/", who: "Алексей (рус.)", sec });
const TG = (post, sec) => ({ k: "tg", tag: "TG", href: "tg://resolve?domain=AlexeyTrainer&post=" + post, web: "https://t.me/AlexeyTrainer/" + post, who: "Алексей (рус.)", sec });
const YT = (id, from, to) => ({ k: "yt", tag: "YT", href: "youtube://www.youtube.com/watch?v=" + id + "&t=" + from + "s", web: "https://youtu.be/" + id + "?t=" + from, who: "Jeremy (англ.)", from, sec: to ? to - from : null });
const YS = (id, sec) => ({ k: "yt", tag: "YT", href: "youtube://www.youtube.com/shorts/" + id, web: "https://youtube.com/shorts/" + id, who: "Jeremy (англ.)", sec });

/*VIDS*/

/* ---------- plan ---------- */
const PLATE = { red: "var(--plate-red)", blue: "var(--plate-blue)", yellow: "var(--plate-yellow)", green: "var(--plate-green)", grey: "var(--plate-grey)" };
const TREADMILL = { a: "walk", n: "Дорожка в наклон", m: "жиросжигание", s: 1, r: "15 мин", rir: "-", work: 900, cues: ["Наклон 8-12%, скорость 4,5-5,5 км/ч", "За поручни не держись", "Тяжело, но можно говорить"] };
const homeCardio = rounds => [
  { a: "march", n: "Марш на месте", m: "жиросжигание", s: rounds, r: "3 мин", rir: "-", work: 180, cues: ["Колени до пояса, руки работают", "Темп: тяжело, но можно говорить", "После каждого марша: степ-джеки"] },
  { a: "jacks", n: "Степ-джеки без прыжков", m: "жиросжигание", s: rounds, r: "1 мин", rir: "-", work: 60, cues: ["Шаг в сторону, руки вверх", "Без прыжков: тихо и без ударов по коленям"] }
];
const DAYS = [
  { id: "mon", d: "Пн", title: "Грудь + трицепс", where: "Зал", time: "80-90 мин", plate: "red",
    notes: ["Разминка: 5 мин велосипед + 2 лёгких подхода первого упражнения.", "Недели 1-2: по 2 подхода, запас 3. С 3-й недели как написано."],
    ex: [
      { a: "bench", n: "Жим штанги лёжа", m: "грудь · трицепс · плечи", s: 3, r: "6-10", rir: "2", rest: 150, cues: ["Лопатки сведены, ноги в пол", "Гриф к низу груди", "Страховочные упоры обязательно"] },
      { a: "incline", n: "Жим гантелей на наклонной 15-30°", m: "верх груди · плечи", s: 3, r: "8-12", rir: "1-2", rest: 120, cues: ["Скамья на 1-2 деления вверх", "Вниз до сильного растяжения груди"] },
      { a: "fly", n: "Сведение в кроссовере сидя", m: "грудь", s: 2, r: "10-15", rir: "1", rest: 90, cues: ["Тросы на уровне плеч", "Пауза 1 с в растяжении", "Плечи ушли вперёд: стоп"] },
      { a: "dips", n: "Брусья в гравитроне", m: "низ груди · трицепс", s: 2, r: "6-12", rir: "1-2", rest: 120, cues: ["Корпус вперёд 20-30°", "Вниз до параллели плеча с полом"] },
      { a: "ohext", n: "Разгибание каната из-за головы", m: "трицепс", s: 3, r: "10-15", rir: "1", rest: 90, cues: ["Спиной к блоку, локти у ушей", "Глубоко за голову, потом до конца"] },
      { a: "pushdown", n: "Разгибание на блоке вниз", m: "трицепс", s: 2, r: "10-15", rir: "1", rest: 90, cues: ["Локти прижаты к бокам", "Внизу выпрями руки полностью"] },
      { a: "skull", n: "Французский жим EZ-грифом", m: "трицепс", s: 2, r: "8-12", rir: "1-2", rest: 120, cues: ["Плечи чуть наклонены к голове", "Гриф за макушку, не ко лбу"] },
      { a: "cgpushup", n: "Отжимания узким хватом", opt: true, m: "трицепс · грудь", s: 2, r: "макс.", rir: "1", rest: 90, cues: ["Ладони под грудью", "Локти вдоль корпуса"] },
      TREADMILL
    ] },
  { id: "tue", d: "Вт", title: "Кардио + пресс", where: "Дома", time: "35 мин", plate: "green",
    notes: ["Кардио: 6 кругов «3 мин марш + 1 мин степ-джеки». Нажимай «Таймер».", "Пресс после кардио."],
    ex: [
      ...homeCardio(6),
      { a: "deadbug", n: "Мёртвый жук", m: "пресс", s: 2, r: "8 на сторону", rir: "2", rest: 45, cues: ["Поясница прижата к полу", "Медленно, на выдохе"] },
      { a: "sideplank", n: "Боковая планка", m: "косые · пресс", s: 2, r: "20-40 с", rir: "2", rest: 45, cues: ["Таз высоко", "Тело в одну линию"] },
      { a: "birddog", n: "Птица-собака", m: "пресс · ягодицы · спина", s: 2, r: "8 на сторону", rir: "2", rest: 45, cues: ["Тянись рукой и ногой", "Таз не крутится, пауза 2 с"] }
    ] },
  { id: "wed", d: "Ср", title: "Ноги + плечи", where: "Зал", time: "80-90 мин", plate: "blue",
    notes: ["Разминка: 5 мин велосипед, 10 приседаний без веса.", "Недели 1-2: по 2 подхода, запас 3."],
    ex: [
      { a: "legpress", n: "Жим ногами", m: "квадрицепс · ягодицы", s: 3, r: "8-12", rir: "1-2", rest: 150, cues: ["Вниз, пока таз не отрывается", "Колени по линии носков", "Не замыкай колени вверху"] },
      { a: "rdl", n: "Румынская тяга с гантелями", m: "бицепс бедра · ягодицы", s: 3, r: "8-10", rir: "2", rest: 150, cues: ["Таз назад, спина прямая", "До сильного растяжения сзади бедра"] },
      { a: "legcurl", n: "Сгибание ног сидя", m: "бицепс бедра", s: 2, r: "10-15", rir: "1", rest: 90, cues: ["Колени на оси тренажёра, валик прижимает бёдра", "Пятки вниз и назад под сиденье", "Обратно медленно до прямых ног"] },
      { a: "legext", n: "Разгибание ног", m: "квадрицепс", s: 2, r: "10-15", rir: "1", rest: 90, cues: ["Чуть отклонись назад", "Низ под контролем"] },
      { a: "ohpress", n: "Жим гантелей сидя", m: "плечи · трицепс", s: 3, r: "8-12", rir: "1-2", rest: 120, cues: ["Локти чуть впереди корпуса", "Вниз до уровня ушей"] },
      { a: "latraise", n: "Махи в сторону в кроссовере", m: "средняя дельта", s: 3, r: "12-20", rir: "0-1", rest: 75, cues: ["Каждой рукой по очереди", "Веди локтем до уровня плеча"] },
      { a: "cablecrunch", n: "Скручивания на блоке", m: "пресс", s: 2, r: "10-15", rir: "1", rest: 60, cues: ["Таз неподвижен", "Рёбра к тазу"] },
      TREADMILL
    ] },
  { id: "thu", d: "Чт", title: "Отжимания + кардио", where: "Дома", time: "30-40 мин", plate: "green",
    notes: ["Отжимания с 3-й недели. Недели 1-2: только кардио.", "Второй раз в неделю на грудь и трицепс."],
    ex: [
      { a: "pushup", n: "Отжимания", m: "грудь · трицепс · плечи", s: 3, r: "макс.", rir: "1-2", rest: 90, cues: ["Тело в одну линию", "Грудь почти до пола", "Меньше 8 раз: руки на скамью"] },
      { a: "cgpushup", n: "Отжимания узким хватом", m: "трицепс", s: 2, r: "макс.", rir: "2", rest: 90, cues: ["Ладони под грудью", "Локти вдоль корпуса"] },
      ...homeCardio(4)
    ] },
  { id: "fri", d: "Пт", title: "Спина + бицепс", where: "Зал", time: "75-85 мин", plate: "yellow",
    notes: ["Разминка: 5 мин гребля + 2 лёгких подхода тяги блока.", "Недели 1-2: по 2 подхода, запас 3."],
    ex: [
      { a: "pulldown", n: "Тяга верхнего блока", m: "широчайшие · бицепс", s: 3, r: "8-12", rir: "1-2", rest: 120, cues: ["Локти вниз к рёбрам", "Вверху полностью вытяни руки"] },
      { a: "csrow", n: "Тяга с упором грудью", m: "середина спины", s: 3, r: "8-12", rir: "1-2", rest: 120, cues: ["Грудь на подушке", "Локти назад"] },
      { a: "cablerow", n: "Тяга нижнего блока сидя", m: "широчайшие · спина", s: 2, r: "10-12", rir: "1", rest: 90, cues: ["Вперёд до растяжения", "Тяни к низу рёбер"] },
      { a: "revfly", n: "Обратная бабочка", m: "задняя дельта", s: 2, r: "12-20", rir: "0-1", rest: 75, cues: ["Руки широко в стороны", "Думай «руки вдаль»"] },
      { a: "inclinecurl", n: "Сгибания на наклонной скамье", m: "бицепс", s: 3, r: "8-12", rir: "1", rest: 90, cues: ["Руки висят за корпусом", "Локти не уводи вперёд"] },
      { a: "preacher", n: "Сгибания на скамье Скотта", m: "бицепс", s: 2, r: "8-12", rir: "1", rest: 90, cues: ["Подмышки к подушке", "Внизу почти выпрями руку"] },
      { a: "hammer", n: "Молотки", m: "бицепс · предплечья", s: 2, r: "10-12", rir: "1", rest: 75, cues: ["Ладони друг к другу", "Локти у корпуса"] },
      { a: "kneeraise", n: "Подъём коленей в упоре", m: "пресс", s: 2, r: "10-15", rir: "1", rest: 60, cues: ["Подкручивай таз вверх", "Без раскачки"] },
      TREADMILL
    ] },
  { id: "sat", d: "Сб", title: "Кардио + ноги", where: "Дома", time: "45-50 мин", plate: "green",
    notes: ["Самое длинное кардио недели: главный помощник для живота.", "8 кругов «3 мин марш + 1 мин степ-джеки»."],
    ex: [
      ...homeCardio(8),
      { a: "splitsquat", n: "Сплит-приседания", m: "квадрицепс · ягодицы", s: 2, r: "10-15 на ногу", rir: "2", rest: 60, cues: ["Широкий шаг", "Заднее колено к полу"] },
      { a: "bridge", n: "Ягодичный мост", m: "ягодицы", s: 2, r: "15-20", rir: "2", rest: 60, cues: ["Толкай пятками", "Пауза 1 с вверху"] },
      { a: "plank", n: "Планка", m: "пресс", s: 2, r: "30-60 с", rir: "2", rest: 45, cues: ["Ягодицы напряжены", "Рёбра вниз"] }
    ] },
  { id: "sun", d: "Вс", title: "Отдых", where: "Отдых", time: "10 мин", plate: "grey",
    notes: ["Полный отдых: мышцы растут, пока ты отдыхаешь.", "Замерь талию на уровне пупка и средний вес за неделю.", "Креатин 5 г и 1 протеин как обычно."], ex: [] }
];

/* ---------- beginner help ---------- */
const HELP = {
  sets: ["Подходы", `<p><b>Подход</b>: делаешь повторы подряд без остановки, потом отдыхаешь.</p>
    <p>«3 подхода» = повторы → отдых → повторы → отдых → повторы.</p>
    <p>После каждого подхода нажми кружок «1», «2», «3»: сам запустится таймер отдыха.</p>`],
  reps: ["Повторы", `<p><b>Повтор</b>: один раз поднять и опустить вес.</p>
    <p>«8-12»: возьми такой вес, с которым получается от 8 до 12 раз с хорошей техникой.</p>
    <p>Получилось больше 12 легко: в следующий раз вес тяжелее. Меньше 8: легче.</p>
    <p>«макс.»: сколько сможешь, но с запасом (см. «Запас»).</p>`],
  rir: ["Запас", `<p><b>Запас</b>: сколько ещё повторов ты смог бы сделать, когда остановился.</p>
    <div class="reps-demo" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="r"></i><i class="r"></i></div>
    <p class="muted">Сделал 8, ещё 2 смог бы: <b>запас 2</b>.</p>
    <p><b>Запас 0</b> = больше ни одного (это «отказ»).</p>
    <p>Мышцы растут, когда подход заканчивается близко к отказу: запас 0-3. Первые 2 недели держи запас 3, чтобы выучить технику.</p>`],
  rest: ["Отдых", `<p>Пауза между подходами. Нажми на плитку «Отдых»: пойдёт таймер, телефон завибрирует, когда пора.</p>
    <p>Тяжёлые упражнения: 2-3 мин. Лёгкие: 1-1,5 мин. Короче не нужно: следующий подход будет слабее.</p>`],
  rounds: ["Круги", `<p><b>Круг</b> кардио дома: 3 мин марш, потом 1 мин степ-джеки. Потом снова.</p>
    <p>«6 кругов» = так 6 раз подряд, без отдыха между ними. Около 24 минут.</p>
    <p>После каждого круга отметь кружок.</p>`],
  work: ["Таймер", `<p>Время одного отрезка кардио. Нажми на плитку, и пойдёт обратный отсчёт.</p>
    <p>Отмечай круги кружками внизу.</p>`],
  frames: ["Кадры", `<p><b>Начало</b>: исходное положение.</p><p><b>Растяжение</b>: нижняя точка, где мышца растянута сильнее всего. Здесь короткая пауза, потом вверх.</p>
    <p>Нажми на кадр, и анимация встанет в это положение. Нажми на анимацию ещё раз, чтобы продолжить.</p>`]
};

const INFO = `
<section class="card newbie">
  <h3>Новичку: 2 минуты</h3>
  <dl class="gloss">
    <div><dt>Повтор</dt><dd>один раз поднять и опустить вес</dd></div>
    <div><dt>Подход</dt><dd>несколько повторов подряд, потом отдых</dd></div>
    <div><dt>3 × 8-12</dt><dd>3 подхода по 8-12 повторов</dd></div>
    <div><dt>Запас 2</dt><dd>остановился, но ещё 2 раза смог бы</dd></div>
    <div><dt>Отказ</dt><dd>больше ни одного повтора с хорошей техникой</dd></div>
    <div><dt>Растяжение</dt><dd>нижняя точка, мышца длинная. Туда идём медленно</dd></div>
  </dl>
  <h4>Как выбрать вес</h4>
  <ol>
    <li>Первый подход: точно лёгкий вес, учишь движение.</li>
    <li>Сделал больше верхней цифры и мог ещё 4+: прибавь.</li>
    <li>Не смог нижнюю цифру: убавь.</li>
    <li>Записывай вес и повторы (заметки в телефоне).</li>
  </ol>
  <h4>Безопасность</h4>
  <ul>
    <li>Жим лёжа только со страховочными упорами.</li>
    <li>Не задерживай дыхание: выдох на усилии.</li>
    <li>Острая боль в суставе: стоп, замени упражнение.</li>
    <li>Мышцы болят 1-3 дня после тренировки: это нормально.</li>
  </ul>
</section>
<section class="card">
  <h3>Каждый день</h3>
  <div class="tiles">
    <div class="tile"><b>2 300</b><small>ккал в день</small></div>
    <div class="tile"><b>150-170 г</b><small>белка в день</small></div>
    <div class="tile"><b>150+ мин</b><small>кардио в неделю</small></div>
    <div class="tile"><b>7-9 ч</b><small>сна</small></div>
  </div>
  <p class="muted">За 12 недель реально: минус 4-6 кг на весах, плюс 1-2 кг мышц, талия меньше. Вес почти не падает 2 недели подряд: убери 150-200 ккал.</p>
</section>
<section class="card">
  <h3>Добавки</h3>
  <ul>
    <li><b>Протеин Rule 1</b> (24 г белка в мерке): как делаешь, нормально. Важна сумма белка за день, а не время.</li>
    <li><b>Креатин</b>: <b>5 г 1 раз в день, каждый день</b>. Второй раз в день тренировки не нужен. Вес +1-2 кг в первые недели: это вода в мышцах, не жир.</li>
  </ul>
</section>
<section class="card">
  <h3>Живот</h3>
  <p>Пресс не сжигает жир на животе. Это проверено в исследованиях и в МРТ-тесте Jeremy. Жир уходит от:</p>
  <ul><li>дефицита калорий,</li><li>кардио: дорожка после зала + марш дома (150+ мин в неделю),</li><li>силовых: они сохраняют мышцы.</li></ul>
</section>
<section class="card">
  <span class="badge b-good">нормально</span>
  <h3>Твой сплит</h3>
  <p>Грудь+трицепс, ноги+плечи, спина+бицепс 3 раза в неделю работает. Главное: тяжёлые подходы и рост весов. Отжимания в четверг дают груди и трицепсу второй раз в неделю.</p>
</section>
<section class="card">
  <span class="badge b-bad">не нужно</span>
  <h3>Каждый день, 6 дней в неделю?</h3>
  <ul>
    <li>200 человек, 10 недель: 3 дня в неделю дали почти столько же, сколько 6.</li>
    <li>Одна мышца каждый день: растёт больше, но через 3 недели болят сухожилия.</li>
    <li>Лучше: 3 тяжёлых дня в зале + кардио и отжимания дома.</li>
  </ul>
</section>
<section class="card" id="ig-review"></section>
<section class="card">
  <span class="badge b-good">в основном научно</span>
  <h3>YouTube Jeremy Ethier</h3>
  <p>Ссылается на исследования и меняет советы, когда наука меняется. Минусы: свои опыты маленькие, громкие заголовки, реклама приложения.</p>
</section>
<details class="card">
  <summary>Исследования (для любопытных)</summary>
  <ol class="refs" id="refs"></ol>
</details>`;

const REFS = [
  ["ACSM 2026: 10+ подходов на мышцу в неделю", "10.1249/MSS.0000000000003897"],
  ["Pelland 2026: объём важнее частоты", "10.1007/s40279-025-02344-w"],
  ["Schoenfeld 2019: 1 или 2 раза в неделю при равном объёме одинаково", "10.1080/02640414.2018.1555906"],
  ["Ramos-Campo 2024: сплит и фулбади одинаково", "10.1519/JSC.0000000000004774"],
  ["Saric 2019: 3 и 6 дней в неделю одинаково", "10.1519/JSC.0000000000002909"],
  ["Robinson 2024: ближе к отказу, больше рост", "10.1007/s40279-024-02069-2"],
  ["Maeo 2023: разгибание из-за головы растит трицепс в 1,4 раза больше", "10.1080/17461391.2022.2100279"],
  ["Kikuchi 2017: отжимания = жим лёжа для роста", "10.1016/j.jesf.2017.06.003"],
  ["Vigotsky 2022: ЭМГ не предсказывает рост мышц", "10.1007/s40279-021-01619-2"],
  ["Ramirez-Campillo 2022: локального жиросжигания нет", "10.5114/hm.2022.110373"],
  ["Jayedi 2024: кардио уменьшает талию, 150+ мин в неделю", "10.1001/jamanetworkopen.2024.52185"],
  ["Morton 2018: белок 1,6 г/кг и выше", "10.1136/bjsports-2017-097608"],
  ["Kreider 2017: креатин безопасен, 3-5 г в день", "10.1186/s12970-017-0173-z"]
];

/* ---------- substitutes: when equipment is busy or the gym has none ---------- */
const LIB = {
  dbbench: { n: "Жим гантелей лёжа", m: "грудь · трицепс · плечи", eq: "гантели", cues: ["Гантели над грудью, локти под 45°", "Вниз до растяжения груди"] },
  machinepress: { n: "Жим в тренажёре от груди", m: "грудь · трицепс", eq: "тренажёр", cues: ["Ручки на уровне середины груди", "Лопатки прижаты к спинке"] },
  inclinemachine: { n: "Жим в тренажёре на верх груди", m: "верх груди · плечи", eq: "тренажёр", cues: ["Сиденье: ручки у верха груди", "Плечи не поднимай к ушам"] },
  inclinebb: { n: "Жим штанги на наклонной", m: "верх груди · плечи", eq: "штанга", cues: ["Наклон 25-30°", "Гриф к верху груди", "Страховочные упоры"] },
  feetuppushup: { n: "Отжимания, ноги на скамье", m: "верх груди · трицепс", eq: "свой вес", r: "макс.", cues: ["Ноги на скамье или стуле", "Тело в линию, грудь почти до пола"] },
  pecdeck: { n: "Бабочка (пек-дек)", m: "грудь", eq: "тренажёр", cues: ["Ручки на уровне плеч", "Пауза в растяжении", "Грудь вверх"] },
  dbfly: { n: "Разводка гантелей лёжа", m: "грудь", eq: "гантели", cues: ["Локти слегка согнуты и не меняются", "Вниз до растяжения, не ниже скамьи"] },
  standfly: { n: "Сведение в кроссовере стоя", m: "грудь", eq: "блок", cues: ["Тросы сверху, шаг вперёд", "Сводишь руки вниз и вперёд"] },
  dipsbw: { n: "Брусья без гравитрона", m: "низ груди · трицепс", eq: "брусья", r: "макс.", cues: ["Корпус вперёд 20-30°", "Тяжело: только медленное опускание"] },
  dbohext: { n: "Разгибание гантели из-за головы", m: "трицепс", eq: "гантель", cues: ["Держи гантель за верхний диск", "Глубоко за голову, локти у ушей"] },
  ropepushdown: { n: "Разгибание с канатом вниз", m: "трицепс", eq: "блок + канат", cues: ["Внизу разведи концы каната", "Локти прижаты к бокам"] },
  benchdips: { n: "Отжимания от скамьи", m: "трицепс · грудь", eq: "скамья/стул", r: "макс.", cues: ["Ладони на краю скамьи за спиной", "Вниз до 90° в локтях"] },
  dbskull: { n: "Французский жим с гантелями", m: "трицепс", eq: "гантели", cues: ["Ладони друг к другу", "Гантели за голову, плечи неподвижны"] },
  hacksquat: { n: "Гакк-приседания", m: "квадрицепс · ягодицы", eq: "тренажёр", cues: ["Спина прижата к спинке", "Вниз до 90° и глубже, если без боли"] },
  goblet: { n: "Гоблет-приседания", m: "квадрицепс · ягодицы", eq: "гантель", cues: ["Гантель у груди", "Колени в сторону носков", "Спина прямая"] },
  smithsquat: { n: "Приседания в Смите", m: "квадрицепс · ягодицы", eq: "Смит", cues: ["Стопы чуть впереди грифа", "Вниз до параллели"] },
  rdlbb: { n: "Румынская тяга со штангой", m: "бицепс бедра · ягодицы", eq: "штанга", cues: ["Гриф скользит по бёдрам", "Таз назад, спина прямая"] },
  backext: { n: "Гиперэкстензия 45°", m: "ягодицы · бицепс бедра · поясница", eq: "тренажёр", cues: ["Валик чуть ниже таза", "Вниз до растяжения, вверх до прямой линии"] },
  hipthrust: { n: "Ягодичный мост со штангой", m: "ягодицы · бицепс бедра", eq: "штанга + скамья", cues: ["Лопатки на скамье", "Вверху пауза 1 с"] },
  lyingcurl: { n: "Сгибание ног лёжа", m: "бицепс бедра", eq: "тренажёр", cues: ["Колени у края скамьи", "Таз прижат к скамье"] },
  machineohp: { n: "Жим в тренажёре вверх", m: "плечи · трицепс", eq: "тренажёр", cues: ["Ручки у подбородка в начале", "Поясницу не выгибай"] },
  ohpbb: { n: "Жим штанги стоя", m: "плечи · трицепс", eq: "штанга", cues: ["Ягодицы и пресс напряжены", "Голова чуть назад, гриф вверх"] },
  dblatraise: { n: "Махи гантелями в стороны", m: "средняя дельта", eq: "гантели", cues: ["Веди локтем", "До уровня плеча, вниз медленно"] },
  seatlatraise: { n: "Махи гантелями сидя", m: "средняя дельта", eq: "гантели + скамья", cues: ["Сидя меньше раскачки", "До уровня плеча"] },
  crunch: { n: "Скручивания на полу", m: "пресс", eq: "коврик", cues: ["Поясница прижата", "Рёбра к тазу"] },
  revcrunch: { n: "Обратные скручивания", m: "пресс", eq: "коврик", cues: ["Подкручивай таз к рёбрам", "Вниз медленно"] },
  hangingraise: { n: "Подъём коленей в висе", m: "пресс", eq: "турник", cues: ["Без раскачки", "Подкручивай таз"] },
  bike: { n: "Велотренажёр", m: "жиросжигание", eq: "велотренажёр", cues: ["Средний темп, можно говорить", "Седло: нога почти прямая внизу"] },
  rower: { n: "Гребной тренажёр", m: "жиросжигание · спина", eq: "гребной", cues: ["Сначала ноги, потом корпус, потом руки", "Средний темп"] },
  assistpullup: { n: "Подтягивания в гравитроне", m: "широчайшие · бицепс", eq: "гравитрон", cues: ["Колени на платформе", "Грудь к перекладине"] },
  pulldownclose: { n: "Тяга блока узким хватом", m: "широчайшие · бицепс", eq: "блок", cues: ["V-рукоять к груди", "Вверху полное растяжение"] },
  pullover: { n: "Пуловер на блоке стоя", m: "широчайшие", eq: "блок", cues: ["Руки почти прямые", "Гриф к бёдрам, вверх до растяжения"] },
  dbrow: { n: "Тяга гантели одной рукой", m: "широчайшие · спина", eq: "гантель + скамья", cues: ["Колено и ладонь на скамье", "Локоть к бедру"] },
  inclinerow: { n: "Тяга гантелей лёжа на наклонной", m: "спина · задняя дельта", eq: "гантели + скамья", cues: ["Грудь на скамье", "Локти назад"] },
  bentfly: { n: "Разводка гантелей в наклоне", m: "задняя дельта", eq: "гантели", cues: ["Наклон почти до параллели", "Руки в стороны, не назад"] },
  facepull: { n: "Тяга каната к лицу", m: "задняя дельта · верх спины", eq: "блок + канат", cues: ["Блок на уровне лица", "Локти высоко, концы каната к ушам"] },
  bayesian: { n: "Сгибания на блоке из-за спины", m: "бицепс", eq: "блок", cues: ["Спиной к блоку, рука позади корпуса", "Локоть не двигается"] },
  dbcurl: { n: "Сгибания с гантелями стоя", m: "бицепс", eq: "гантели", cues: ["Ладони вверх", "Локти у корпуса"] },
  bbcurl: { n: "Сгибания со штангой (EZ)", m: "бицепс · предплечья", eq: "штанга/EZ", cues: ["Локти у корпуса", "Без раскачки"] },
  conccurl: { n: "Концентрированные сгибания", m: "бицепс", eq: "гантель + скамья", cues: ["Локоть упирается в бедро", "Вниз до почти прямой руки"] },
  cablehammer: { n: "Молотки на блоке с канатом", m: "бицепс · предплечья", eq: "блок + канат", cues: ["Ладони друг к другу", "Локти у корпуса"] }
};
const EQ = { bench: "штанга", incline: "гантели", fly: "блок", dips: "гравитрон", ohext: "блок + канат", pushdown: "блок", skull: "EZ-гриф", cgpushup: "свой вес", pushup: "свой вес",
  walk: "дорожка", legpress: "тренажёр", rdl: "гантели", legcurl: "тренажёр", legext: "тренажёр", ohpress: "гантели", latraise: "блок", cablecrunch: "блок + канат",
  pulldown: "блок", csrow: "тренажёр", cablerow: "блок", revfly: "тренажёр", inclinecurl: "гантели", preacher: "скамья Скотта", hammer: "гантели", kneeraise: "стойка", splitsquat: "свой вес" };
const ALTS = {
  bench: ["dbbench", "machinepress", "pushup"], incline: ["inclinebb", "inclinemachine", "feetuppushup"], fly: ["pecdeck", "dbfly", "standfly"],
  dips: ["dipsbw", "machinepress", "pushup"], ohext: ["dbohext", "skull"], pushdown: ["ropepushdown", "benchdips", "cgpushup"], skull: ["dbskull", "dbohext", "ohext"],
  cgpushup: ["benchdips", "pushdown"], walk: ["bike", "rower"],
  legpress: ["hacksquat", "goblet", "smithsquat"], rdl: ["rdlbb", "backext", "hipthrust"], legcurl: ["lyingcurl", "rdl"], legext: ["goblet", "splitsquat"],
  ohpress: ["machineohp", "ohpbb"], latraise: ["dblatraise", "seatlatraise"], cablecrunch: ["crunch", "revcrunch", "kneeraise"],
  pulldown: ["assistpullup", "pulldownclose", "pullover"], csrow: ["dbrow", "inclinerow", "cablerow"], cablerow: ["dbrow", "inclinerow", "csrow"], revfly: ["bentfly", "facepull"],
  inclinecurl: ["bayesian", "dbcurl"], preacher: ["conccurl", "bbcurl"], hammer: ["cablehammer", "bbcurl"], kneeraise: ["hangingraise", "revcrunch", "cablecrunch"]
};
const ALTS_HOME = { pushup: ["feetuppushup"], cgpushup: ["benchdips"], deadbug: ["revcrunch"], plank: ["crunch"] };
const MAIN = {};
for (const d of DAYS) for (const x of d.ex) if (!MAIN[x.a]) MAIN[x.a] = x;
const libOf = id => LIB[id] || MAIN[id];
const altsOf = (day, x) => (day.where === "Дома" ? ALTS_HOME : ALTS)[x.a] || [];
function activeEx(day, x, k) {
  const ids = altsOf(day, x); if (k < 0 || k >= ids.length) return x;
  const L = libOf(ids[k]);
  return { ...x, a: ids[k], n: L.n, m: L.m, cues: L.cues, r: L.r || x.r, opt: x.opt, was: x.n };
}
const altKey = (dayId, i) => "gx:alt:" + dayId + ":" + i;

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mmss = s => Math.floor(s / 60) + ":" + String(Math.max(0, Math.floor(s % 60))).padStart(2, "0");
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const todayISO = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
const todayId = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];
const has3D = !!(window.Gx3D && window.Gx3D.supported());
const STILL_MODES = new Set(["rep", "alt"]);

function vshort(v) { return v.from != null ? "с " + mmss(v.from) : v.sec ? v.sec + " с" : v.k === "yt" ? "≤60 с" : "≤50 с"; }
function vlen(v) { return v.sec ? (v.from != null ? "с " + mmss(v.from) + ", " + v.sec + " с" : v.sec + " с") : (v.from != null ? "с " + mmss(v.from) : v.k === "yt" ? "до 60 с" : "до 50 с"); }
function vidHTML(v) {
  const len = vlen(v);
  return `<a class="vid ${v.k}" href="${esc(v.href)}"><span class="s">${v.tag}</span>▶ ${esc(v.who)}${len ? ` <em>${esc(len)}</em>` : ""}</a>`;
}
const q = k => `<button class="q" type="button" data-help="${k}" aria-label="Что это: ${esc(HELP[k][0])}">?</button>`;

/* ---------- views ---------- */
function renderDays(active) {
  $("#days").innerHTML = DAYS.map(d => `<button class="day" role="tab" type="button" data-id="${d.id}" aria-selected="${d.id === active}" aria-label="${esc(d.d + ": " + d.title)}" style="--p:${PLATE[d.plate]}">
    <span class="now">${d.id === todayId ? "сегодня" : ""}</span><span class="p" aria-hidden="true"></span><span class="d">${d.d}</span></button>`).join("");
  $("#infobtn").setAttribute("aria-pressed", String(active === "info"));
}

function card(day, main, i, done, k = -1) {
  const x = activeEx(day, main, k), ids = altsOf(day, main);
  const chip = (kk, id, L) => `<button type="button" class="chip" data-alt="${kk}" aria-pressed="${kk === k || (kk === -1 && k < 0)}">${esc(L.n)}<small>${esc(EQ[id] || L.eq || "")}</small></button>`;
  const swaps = ids.length ? `<div class="swaps"><span class="swl">Занято или нет в зале? Замени:</span><div class="swrow">${chip(-1, main.a, main)}${ids.map((id, kk) => chip(kk, id, libOf(id))).join("")}</div></div>` : "";
  const sets = Array.from({ length: x.s }, (_, j) => `<button class="set" type="button" data-k="${i}-${j}" aria-pressed="${!!done[i + "-" + j]}" aria-label="${x.work ? "Круг" : "Подход"} ${j + 1}">${j + 1}</button>`).join("");
  const allDone = Array.from({ length: x.s }).every((_, j) => done[i + "-" + j]);
  const list = VIDS[x.a] || [], al = list.find(v => v.k !== "yt"), je = list.find(v => v.k === "yt");
  const extra = list.filter(v => v !== al && v !== je).map(vidHTML).join("");
  const vb = (v, who, app) => v
    ? `<div class="vcell"><a class="vbtn ${v.k}" href="${esc(v.href)}"><span class="ic">▶</span><span>${who}<small>${esc(app)} · ${esc(vshort(v))}</small></span></a><a class="vweb" href="${esc(v.web)}" target="_blank" rel="noopener" aria-label="Открыть в браузере">веб</a></div>`
    : `<span class="vbtn none">У ${who === "Алексей" ? "Алексея" : "Jeremy"} нет ролика на это</span>`;
  const vrow = `<div class="vrow">${vb(al, "Алексей", al && al.k === "tg" ? "Telegram" : "Instagram")}${vb(je, "Jeremy", "YouTube")}</div>`;
  const mode = has3D ? window.Gx3D.modeOf(x.a) : "";
  const stills = has3D && STILL_MODES.has(mode) ? `<div class="stills">
      <button class="still" type="button" data-e="0"><canvas data-still="${x.a}" data-e="0" aria-hidden="true"></canvas><span>Начало</span></button>
      <button class="still" type="button" data-e="1"><canvas data-still="${x.a}" data-e="1" aria-hidden="true"></canvas><span>Растяжение</span></button>
      ${q("frames")}</div>` : "";
  const timerTile = x.work
    ? `<div class="num tap"><button type="button" class="hit" data-time="${x.work}" data-kind="Кардио" data-n="${esc(x.n)}"><small>Таймер</small><b>${mmss(x.work)}</b></button>${q("work")}</div>`
    : x.rest
      ? `<div class="num tap"><button type="button" class="hit" data-time="${x.rest}" data-kind="Отдых" data-n="${esc(x.n)}"><small>Отдых</small><b>${mmss(x.rest)}</b></button>${q("rest")}</div>`
      : `<div class="num"><small>Отдых</small><b>-</b></div>`;
  return `<article class="ex${allDone ? " done" : ""}" data-i="${i}">
    <div class="ex-top"><span class="ex-n">${i + 1}</span><h3>${esc(x.n)}${x.opt ? `<span class="opt">по желанию</span>` : ""}${x.was ? `<span class="was">вместо: ${esc(x.was)}</span>` : ""}</h3></div>
    ${swaps}
    <div class="stage">${has3D ? `<canvas data-a="${x.a}" aria-label="3D анимация: ${esc(x.n)}"></canvas>` : `<div class="nogl">3D не поддерживается на этом устройстве. Смотри видео ниже.</div>`}
      <span class="muscle"><i></i>${esc(x.m)}</span>${has3D ? `<span class="hint">← крути → · тап: пауза</span>` : ""}</div>
    ${vrow}
    ${stills}
    <div class="ex-body">
      <div class="nums">
        <div class="num"><small>${x.work ? "Кругов" : "Подходы"}</small><b>${x.s}</b>${q(x.work ? "rounds" : "sets")}</div>
        <div class="num"><small>${x.work ? "Время" : "Повторы"}</small><b>${esc(x.r)}</b>${x.work ? "" : q("reps")}</div>
        ${x.work ? `<div class="num"><small>Темп</small><b>средний</b></div>` : `<div class="num"><small>Запас</small><b>${esc(x.rir)}</b>${q("rir")}</div>`}
        ${timerTile}
      </div>
      <div class="sets">${x.s > 4 ? "" : "<span>Сделано:</span>"}${sets}</div>
      <ul class="cues">${x.cues.map(c => `<li>${esc(c)}</li>`).join("")}</ul>
      ${extra ? `<div class="vmore">${extra}</div>` : ""}
    </div>
  </article>`;
}

function renderDay(id) {
  const day = DAYS.find(d => d.id === id) || DAYS[0];
  const done = store.get("gx:" + todayISO() + ":" + day.id) || {};
  const tip = store.get("gx:tip-hidden") ? "" : `<div class="tip" id="tip"><p><b>Новичок?</b> Нажми «?» на плитках: там объяснение подходов, повторов, запаса и отдыха.</p><button type="button" id="tip-x" aria-label="Скрыть подсказку">✕</button></div>`;
  $("#view").innerHTML = `
    <section class="dayhead" style="--p:${PLATE[day.plate]}">
      <span class="meta">${esc(day.where)} · ${esc(day.time)}</span>
      <h2>${esc(day.d)} · ${esc(day.title)}</h2>
      <ul>${day.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>
    </section>
    ${day.ex.length ? tip : ""}
    <div class="exlist" style="--p:${PLATE[day.plate]}" data-day="${day.id}">${day.ex.map((x, i) => card(day, x, i, done, store.get(altKey(day.id, i)) ?? -1)).join("")}</div>`;
  attach3D($("#view"));
}
function attach3D(root) {
  if (!has3D) return;
  root.querySelectorAll("canvas[data-a]").forEach(cv => window.Gx3D.attach(cv, cv.dataset.a));
  root.querySelectorAll("canvas[data-still]").forEach(cv => window.Gx3D.still(cv, cv.dataset.still, +cv.dataset.e));
}

function renderInfo() {
  $("#view").innerHTML = `<div class="info">${INFO}</div>`;
  $("#refs").innerHTML = REFS.map(([t, doi]) => `<li>${esc(t)}. <a href="https://doi.org/${esc(doi)}" target="_blank" rel="noopener">doi</a></li>`).join("");
  if (window.IG_REVIEW) $("#ig-review").innerHTML = window.IG_REVIEW;
}

function show(id, push) {
  const valid = id === "info" || DAYS.some(d => d.id === id);
  if (!valid) id = todayId;
  renderDays(id);
  if (id === "info") renderInfo(); else renderDay(id);
  if (push) { try { history.replaceState(null, "", "#" + id); } catch (e) {} }
  window.scrollTo(0, 0);
}

/* ---------- help sheet ---------- */
function openHelp(k) {
  const h = HELP[k]; if (!h) return;
  $("#sheet-title").textContent = h[0]; $("#sheet-body").innerHTML = h[1];
  $("#sheet").hidden = false; $("#sheet-close").focus();
}
function closeHelp() { $("#sheet").hidden = true; }
$("#sheet-close").addEventListener("click", closeHelp);
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet") closeHelp(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#sheet").hidden) closeHelp(); });

$("#days").addEventListener("click", e => { const b = e.target.closest(".day"); if (b) show(b.dataset.id, true); });
$("#infobtn").addEventListener("click", () => show($("#infobtn").getAttribute("aria-pressed") === "true" ? todayId : "info", true));
window.addEventListener("hashchange", () => show(location.hash.slice(1), false));

$("#view").addEventListener("click", e => {
  const ch = e.target.closest(".chip");
  if (ch) {
    const art = ch.closest(".ex"), dayId = art.closest("[data-day]").dataset.day, i = +art.dataset.i, day = DAYS.find(d => d.id === dayId), k = +ch.dataset.alt;
    store.set(altKey(dayId, i), k);
    const tmp = document.createElement("div"); tmp.innerHTML = card(day, day.ex[i], i, store.get("gx:" + todayISO() + ":" + dayId) || {}, k);
    const fresh = tmp.firstElementChild; art.replaceWith(fresh); attach3D(fresh);
    return;
  }
  const help = e.target.closest("[data-help]");
  if (help) { openHelp(help.dataset.help); return; }
  if (e.target.closest("#tip-x")) { store.set("gx:tip-hidden", true); const t = $("#tip"); if (t) t.remove(); return; }
  const st = e.target.closest(".still");
  if (st) { const main = st.closest(".ex").querySelector("canvas[data-a]"); if (main) window.Gx3D.seek(main, +st.dataset.e); return; }
  const set = e.target.closest(".set");
  if (set) {
    const dayId = set.closest("[data-day]").dataset.day, key = "gx:" + todayISO() + ":" + dayId;
    const done = store.get(key) || {}; const on = set.getAttribute("aria-pressed") !== "true";
    done[set.dataset.k] = on; store.set(key, done); set.setAttribute("aria-pressed", String(on));
    const c = set.closest(".ex"); c.classList.toggle("done", [...c.querySelectorAll(".set")].every(s => s.getAttribute("aria-pressed") === "true"));
    const r = c.querySelector("[data-time]");
    if (on && r && r.dataset.kind === "Отдых") startTimer(+r.dataset.time, r.dataset.n, "Отдых");
    return;
  }
  const t = e.target.closest("[data-time]");
  if (t) startTimer(+t.dataset.time, t.dataset.n, t.dataset.kind);
});
$("#view").addEventListener("gx-pause", e => {
  const st = e.target.closest(".stage"); if (!st) return; let p = st.querySelector(".paused");
  if (e.detail && !p) { p = document.createElement("span"); p.className = "paused"; p.textContent = "пауза"; st.appendChild(p); }
  if (!e.detail && p) p.remove();
});

/* ---------- timer ---------- */
let tEnd = 0, tTick = 0, wake = null;
async function lockScreen() { try { if (navigator.wakeLock && !wake) { wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); } } catch (e) { wake = null; } }
function stopTimer() { clearInterval(tTick); tTick = 0; $("#timer").hidden = true; $("#timer").classList.remove("over"); if (wake) { wake.release().catch(() => {}); wake = null; } }
function tick() {
  const left = Math.ceil((tEnd - Date.now()) / 1000);
  if (left <= 0) {
    $("#timer-t").textContent = "0:00";
    if (!$("#timer").classList.contains("over")) {
      $("#timer").classList.add("over"); $("#timer-lbl").textContent = $("#timer").dataset.kind === "Кардио" ? "Готово, дальше" : "Следующий подход";
      try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch (e) {}
    }
    if (left < -20) stopTimer();
    return;
  }
  $("#timer-t").textContent = mmss(left);
}
function startTimer(sec, name, kind) {
  tEnd = Date.now() + sec * 1000; $("#timer").classList.remove("over"); $("#timer").dataset.kind = kind;
  $("#timer-lbl").textContent = kind + " · " + name; $("#timer").hidden = false; tick();
  clearInterval(tTick); tTick = setInterval(tick, 250); lockScreen();
}
$("#timer-stop").addEventListener("click", stopTimer);
$("#timer-plus").addEventListener("click", () => { tEnd = Math.max(tEnd, Date.now()) + 30000; $("#timer").classList.remove("over"); tick(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && tTick) lockScreen(); });

show(location.hash.slice(1) || todayId, false);
