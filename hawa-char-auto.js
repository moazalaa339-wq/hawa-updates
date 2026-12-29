/* التحميل التلقائي لاستوديو إنشاء الشخصيات — ملف شامل بيتبعت للـ AI (v2.89.74) */
(function () {
  'use strict';
  const RULES = String.raw`/* =============================================================================
   HAWA_CHARACTER_AUTO — التلقائي الشامل لاستوديو إنشاء الشخصيات في محرك هوا (Hawa Engine)
   =============================================================================
   ابعت الملف ده كله للـ AI واكتب تحته طلبك، مثلاً:  «اصنع شخصية خنزير»
   ============================================================================= */

/* ============================== 0) مهمتك يا AI ==============================
أنت بتكتب ملف شخصية واحد (JavaScript) لاستوديو إنشاء الشخصيات في محرك هوا.
المستخدم هيكتب لك وصف شخصية (حيوان، إنسان، وحش، روبوت، أي حاجة). المطلوب:
  - شخصية احترافية جداً، كرتونية لطيفة ومميزة، بنسب صح، ومفاصل حقيقية متظبطة.
  - أنيميشن وقوف (تنفس + رمش) ومشي وجري وقفز طبيعي ومناسب لنوع الكائن.
  - كل حاجة في الشكل تبقى بارامتر يتعدّل مباشرة (ألوان، أحجام، أطوال، أشكال، إكسسوارات...).
اطلع الملف كامل في بلوك كود واحد من غير أي اختصار ومن غير "..." ومن غير "باقي الكود زي ما هو".
ممنوع تكتب أي شرح جوه الرد غير بلوك الكود (ممكن سطر واحد قبله بس).

/* ============================== 1) شكل الملف (إجباري حرفياً) ==============================
الملف لازم يعرّف متغير واحد اسمه HAWA_CHARACTER بالشكل ده بالظبط:

  const HAWA_CHARACTER = {
    name: 'اسم الشخصية بالعربي',
    version: 1,
    params: [ ...كل البارامترات... ],
    build: function (T, P) { ... return { root, joints, parts, rest, mats }; },
    animate: function (rig, dt, s, P) { ... }
  };

قواعد صارمة:
  (أ) ممنوع import / require / export / fetch / setTimeout / setInterval / document / window.* (إلا Math).
  (ب) ممنوع تنادي أي Game.* أو game.* جوه الملف — الاستوديو والمحرك بيلفّوا الملف بنفسهم.
  (ج) T = مكتبة THREE.js إصدار r160 (استخدم T.Group, T.Mesh, T.SphereGeometry ... إلخ). ممنوع THREE.CapsuleGeometry لو مش متأكد — مسموح في r160 بس فضّل Sphere/Cylinder/Box/Cone/Torus/Lathe.
  (د) P = كائن فيه قيم البارامترات الحالية: P.bodyColor, P.height ... (المفتاح = key في params).
  (هـ) build لازم ترجع كائن فيه root على الأقل (T.Group). الاستوديو بيعيد استدعاء build كل ما بارامتر يتغير.
  (و) animate بتتنادى كل فريم: متعملش فيها new لأي حاجة (ولا new T.Vector3) — جهّز اللي محتاجه في build وخزّنه في rig.
  (ز) الشخصية واقفة على الأرض: أسفل القدم/الحافر بالظبط عند y = 0 في وضع الراحة. الوش ناحية +Z. اليمين = -X للشخصية (يعني إيد الشخصية اليمين عند x سالب لما تبص ناحية +Z). أعلى = +Y.
  (ح) الوحدة = متر. إنسان طبيعي ≈ 1.7 ، طفل/كائن كيوت ≈ 1.0–1.4 ، خنزير على 4 رجول ≈ 0.7 ارتفاع و 1.1 طول. خلي بارامتر "size" (مقياس عام) بيضرب root.scale.
  (ط) الملف لازم يشتغل لوحده: كل الدوال المساعدة جوه الملف (فوق HAWA_CHARACTER أو جوه build).

/* ============================== 2) البارامترات params (أهم جزء) ==============================
كل عنصر:
  { key:'bodyColor', label:'لون الجسم', group:'الألوان', type:'color', value:'#f4a6b8' }
  { key:'earSize',   label:'حجم الودان', group:'الراس', type:'number', value:1, min:0.3, max:2.5, step:0.05 }
  { key:'tail',      label:'ديل', group:'الجسم', type:'boolean', value:true }
  { key:'eyeStyle',  label:'شكل العين', group:'الوش', type:'select', options:['round','sleepy','angry','star','happy'], value:'round' }
  { key:'title',     label:'نص', group:'عام', type:'text', value:'' }
الأنواع المسموحة: color | number | boolean | select | text  (اكتبها كده بالظبط).
group = اسم القسم في نافذة البارامترات (عربي). رتّب الأقسام: عام، الجسم، الراس، الوش، العيون، الشعر/الفرو، الإيدين، الرجلين، اللبس، الإكسسوارات، الألوان، الحركة.

المطلوب "كل الاحتمالات حرفياً" — لازم تحط بارامترات كتير جداً (على الأقل 45 بارامتر، والأحسن 60+):
  - مقياس عام size، طول height، عرض width، تخن/وزن chubby، طول الرقبة، طول الجذع.
  - الراس: حجم الراس، شكله (select: round/oval/square/pear/...)، عرض الوش، شكل الأنف/الخشم (select) وحجمه، الودان (select شكل + حجم + زاوية + لون جوه الودن).
  - العيون: شكل (select)، حجم، المسافة بينهم، لون القزحية، رمش (boolean)، حواجب (select)، بريق العين (boolean).
  - البق: شكل (select: smile/open/tongue/teeth/o/...)، حجم، لسان (boolean) ولون اللسان، خدود (boolean) ولونها.
  - الشعر/الفرو/القرون/الريش: select لكل شكل + لون + حجم.
  - الدراعات والرجلين: طول، تخن، شكل الإيد/الحافر/المخلب (select)، عدد الصوابع لو مناسب.
  - الديل: boolean + شكل (select) + طول + لف.
  - اللبس: select للنوع (none/tshirt/suit/hoodie/overalls/dress/armor/...) + لون لكل قطعة.
  - النظارة: select (none/round/square/sunglasses/heart/goggles/monocle) + لون الإطار + لون العدسة.
  - على الراس: select (none/cap/crown/tophat/beanie/cowboy/chef/helmet/bow/flower/headphones/horns) + لون.
  - إكسسوارات: boolean لكل واحد (شنطة، كوفية/إيشارب، حزام، ساعة، جرس رقبة، كيب...) + ألوانها.
  - الخامة: select (toon/soft/glossy/flat) ، outline (boolean) + سُمك الـ outline + لون الـ outline.
  - الحركة: سرعة المشي، نطاق المرجحة، ارتفاع القفزة البصري، bounciness (هزّة الجسم)، شخصية الحركة (select: normal/happy/heavy/sneaky/robot).
  - كل لون في كل جزء لازم يبقى بارامتر color لوحده.
كل بارامتر لازم يأثر فعلاً على الشكل أو الحركة (ممنوع بارامتر ملوش أثر).
القيم الافتراضية = الشكل الأجمل اللي المستخدم طلبه.

/* ============================== 3) الستايل الكرتوني (الافتراضي — لو المستخدم طلب واقعي طبّق 3-ب بداله) ==============================
  - خامات Toon: T.MeshToonMaterial مع gradientMap (اعمله DataTexture 3 أو 4 درجات NearestFilter) — 
  - Outline كرتوني غامق: نسخة من كل ميش مهم بخامة MeshBasicMaterial({color:outlineColor, side:T.BackSide}) ومكبّرة شوية (scale × (1 + outlineWidth)) وتتحط ابن للميش الأصلي. خلّيه اختياري ببارامتر.
  - وش لطيف: عيون كبيرة لامعة (بياض + قزحية + بؤبؤ + نقطة لمعة بيضا)، بق واضح، لسان، خدود وردي، رمش (جفن بيتقفل).
  - نسب كرتونية حلوة: راس أكبر شوية من الواقع، جسم ممتلئ ولطيف، أطراف مستديرة، ألوان مبهجة متناسقة.
  - Low-poly لكن ناعم: Sphere(24,18) للحاجات الكبيرة، (16,12) للصغيرة. شارك نفس الـ geometry بين الأجزاء المتشابهة.
  - أقصى حد ≈ 220 ميش (بالـ outline). الأداء مهم على الموبايل.
  - العيون تقدر تبص للكاميرا/اللاعب: s.lookTarget (موضع عالمي T.Vector3 أو null) — لو موجود لف rig.joints.eyes / head بخفة ناحيته (حد أقصى 35° للراس) باستخدام متجهات جاهزة متخزنة في rig.

/* ============================== 3-ب) الستايل الواقعي (بيلغي الفقرة 3 كلها) ==============================
لو الطلب فيه «واقعي / realistic / حقيقي / زي GTA»:
  - خامة MeshStandardMaterial (جلد roughness 0.6، قماش 0.9). ممنوع Toon وممنوع outline وممنوع خدود وردي وعيون كرتونية.
  - نسب إنسان حقيقي: الطول 1.75 ، الراس = الطول / 7.5 ، عرض الكتفين 0.44 ، الحوض 0.32 ، الرقبة قصيرة (ظاهر منها 0.07) وتخينة (نصف قطر 0.06).
  - الجسم متصل: الجذع قطعة واحدة أو اتنين بـ T.LatheGeometry (صدر عريض، وسط أضيق، حوض) ومضغوط في العمق scale.z = 0.65.
  - كل عضمة دراع/رجل = CylinderGeometry بقطرين مختلفين (openEnded) + كرة في كل مفصل (كتف، كوع، ركبة) بنفس نصف القطر، عشان مفيش فجوات ولا حواف.
  - الكم والبنطلون يغطوا العضو بنصف قطر أكبر 0.006 بس، والكتف كرة مندمجة في الصدر مش صندوق أو أسطوانة طايرة.
  - الإيد: كف + 5 صوابع متلاصقين بالكف. الوش: أنف وشفايف وجفون وحواجب وودان بحجم صغير حقيقي.
  - كفاية 25 إلى 35 بارامتر: الأولوية لجودة الشكل مش لعدد البارامترات. حد الميشات 160.
  - قبل التسليم راجع: مفيش جزء منفصل عن جاره، مفيش تداخل ظاهر، الإيد بتوصل لنص الفخذ.
(الهيكل والمفاصل والأنيميشن في 4 و 5 زي ما هم.)

/* ============================== 4) الهيكل والمفاصل (rig) ==============================
اعمل هيكل مفاصل حقيقي: كل مفصل = T.Group في مكان المفصل الحقيقي (pivot)، والميشات أبناء ليه، عشان اللف يبقى من المفصل مش من نص العضمة.
الأسماء المطلوبة في rig.joints (اللي ينطبق على نوع الكائن):
  hips (الحوض/مركز الجسم) ← spine ← chest ← neck ← head ← (jaw, earL, earR, eyeL, eyeR, lidL, lidR, browL, browR)
  ذو قدمين:  shoulderL → elbowL → handL ، shoulderR → elbowR → handR ، hipL → kneeL → footL ، hipR → kneeR → footR
  ذو 4 رجول: frontLegL(كتف) → frontKneeL → frontFootL ، frontLegR ... ، backLegL(فخذ) → backKneeL → backFootL ، backLegR ...
  tail0 → tail1 → tail2 (ديل بسلسلة) ، wingL / wingR لو فيه جناح.
rig.rest = لكل مفصل: { x,y,z (position), rx,ry,rz (rotation) } وقت الراحة — animate بتبدأ كل فريم من rest وتضيف عليه.
rig.parts = مراجع للميشات المهمة (body, head, mouth, tongue...) لو حد حب يبرمجها بعدين.
rig.mats = الخامات (عشان تتغيّر لو احتاج).
الرجول لازم تبقى طولها بالظبط واصل للأرض: hipY = طول الفخذ + طول الساق + ارتفاع القدم.

/* ============================== 5) الأنيميشن animate(rig, dt, s, P) ==============================
s (حالة الحركة) فيه:
  s.mode  : 'idle' | 'walk' | 'run' | 'jump'  (أو id من modes لو عرّفتها — شوف الفقرة اللي بعد الكلام ده)
  s.moving: true لو بيمشي أو بيجري   s.run: true لو بيجري   s.air: true لو في الهوا
  s.speed : السرعة م/ث (المشي ≈ 2.2 ، الجري ≈ 6)
  s.phase : طور الخطوة بالراديان (بيزيد تلقائي وبيسرع في الجري) — استخدمه للدورة: sin(s.phase)
  s.t     : الوقت الكلي بالثواني (للتنفس والرمش)
  s.vy    : السرعة الرأسية (موجب = طالع ، سالب = نازل)
  s.jumpK : 0..1 (التحضير قبل القفزة والهبوط بعدها)
  s.grounded: عكس air
  s.lookTarget: T.Vector3 عالمي أو null
الحركات الخاصة بالشخصية (اعملها لو الشكل عنده حركة مميزة زي طيران أو زحف أو سباحة):
  عرّف في HAWA_CHARACTER مصفوفة modes بالحركات اللي الشخصية تقدر تعملها، والاستوديو بيعمل زر لكل حركة أوتوماتيك:
    modes: [
      { id: 'fly', label: 'طيران', icon: '🕊️', moving: true, air: true, speed: 3 },
      { id: 'crawl', label: 'زحف', icon: '🐛', moving: true, speed: 0.8, phase: 4 }
    ]
  - id: حروف إنجليزية صغيرة وأرقام و_ بس، بدون مسافات، أقصى 24 حرف. ممنوع 'idle' (الوقوف موجود دايمًا)
  - label: اسم الزر بالعربي. icon: إيموجي واحد يمثل الحركة
  - moving: بتتحرك ولا لأ. run: جري. air: في الهوا. hop: قفزة بقوس زي القفز الافتراضي
  - speed: السرعة بالمتر في الثانية (المشي 2.2، الجري 6). phase: سرعة دورة الخطوة (اختياري)
  - في animate: اتعامل مع كل id في s.mode لوحده (مثلاً if (s.mode === 'fly') {...}) والحركة تبقى مختلفة عن المشي، مش نسخة منه
  - لو الشخصية مفيهاش حركات خاصة: سيب modes بره الملف، والافتراضي (وقوف/مشي/جري/قفز) هيشتغل
  - التصدير بيفهم نفس الـ id من CH.force في سكربت تاني، فالحركة بتشتغل في اللعب زي ما هي في الاستوديو

المحرك/الاستوديو بيحرّك root لفوق وتحت في القفزة — انت متحركش root.position.y (حرّك hips بس).
القواعد:
  - ابدأ كل مفصل من rig.rest وبعدين ضيف الحركة. استخدم تنعيم: v += (target - v) * min(1, dt*k) عشان الانتقال بين الوقوف/المشي/الجري/القفز يبقى ناعم من غير نط.
  - ممنوع scale.y = 1 (أو أي رقم مطلق) لعضو اتعمل بحجم معين: الجفن والعين والشعر بيتعملوا بـ mesh(G.small, m, sx, sy, sz) وبعدين الحركة بتحط رقم مطلق فيطلعوا طوال. استخدم عامل نسبي: الأساس × العامل (زي lid * base)، وخزّن الأساس في userData.
  - الرمش: خزّن موعد الرمشة الجاية في rig (blinkAt)، وابدأها بقيمة سالبة وخليها تتحسب من s.t الحالي، عشان أول فريم بعد إعادة البناء ما يرمشش فوراً
  - الوقوف idle: تنفس (chest scale.y يزيد 2-3% وبطء)، هزة راس خفيفة، رمش كل 2.5–4.5 ثانية (lid scale.y لـ 0.1 في 0.12 ثانية)، ديل بيتهز، ودان بتهتز ساعات.
  - المشي ذو قدمين: hipL.rx = sin(ph)*0.5 ، hipR = عكسه ، الركبة بتتني بس في مرحلة رفع الرجل: kneeX = max(0, -sin(ph))*0.9 ، القدم بتفضل موازية للأرض، الدراعات عكس الرجول sin(ph)*0.45 مع كوع متني 0.25، الجسم بيطلع وينزل |sin(ph)|*0.04 (مرتين في الدورة)، لف بسيط للحوض حوالين y.
  - الجري: نفس الفكرة بس سعة أكبر (رجل 0.95، ركبة لحد 1.6، دراع 0.9 وكوع 1.2)، الجسم مايل لقدام 0.15–0.25، الهزة أكبر، لحظة طيران قصيرة.
  - المشي/الجري لـ 4 رجول: مشية trot (القطري مع بعض: أمامي شمال + خلفي يمين) في المشي، والجري gallop/bound (الأماميين مع بعض والخلفيين مع بعض بفرق طور ~0.5) مع ثني العمود الفقري. الراس بتتهز مع الخطوة، الودان والديل بيترجّوا بتأخير (spring).
  - القفز: s.jumpK في الأرض = تحضير (اقعد: ركب متنية، جسم نازل لتحت hips.y -= 0.12*jumpK)، في الهوا (s.air): طالع = الرجول متنية لتحت والدراعات لفوق، نازل = الرجول بتمد لتحت تستعد للهبوط، بعد الهبوط ارتداد بسيط.
  - شخصية الحركة P.moveStyle: happy = نطّات أكبر وراس بتتهز، heavy = بطيء وسعة صغيرة وهزة أرض، sneaky = منحني ورجول قصيرة الخطوة، robot = حركات مقطّعة (round للطور).
  - الأنيميشن لازم يكون جميل ومحترف ومناسب للكائن (خنزير بيترجرج جسمه، أرنب بيتنطط، روبوت مكانيكي...).

/* ============================== 6) اللي بيحصل للملف بعد كده (للعلم) ==============================
  - الاستوديو بيعرض الشخصية على منصة، ونافذة بارامترات بتتعمل أوتوماتيك من params، وأزرار حركات (وقوف + الحركات الافتراضية أو الـ modes اللي عرّفتها).
  - الكاميرا: التصدير لقسم البرمجة بيظبط مسافة الكاميرا (الشخص الثالث) على طول الشخصية أوتوماتيك، ومتحطش كاميرا في ملف الشخصية.
  - التصدير لـ «كائن برمجي»: الشخصية بتتبني على root الكائن في العالم، وبتمشي/تجري لوحدها حسب سرعة الكائن.
  - التصدير لـ «قسم البرمجة»: الشخصية بتتركب على اللاعب مكان جسمه الأصلي وبتتحرك بحركته (مشي/جري/قفز).
  - البارامترات بتتحول Game.defineParams بالقيم الحالية، فلازم كل key يبقى إنجليزي من غير مسافات وفريد.

/* ============================== 7) Checklist قبل ما تسلّم ==============================
  [ ] const HAWA_CHARACTER = {...} موجود، فيه name, params, build, animate
  [ ] مفيش Game.* ولا import ولا document ولا window
  [ ] 45+ بارامتر، كلهم ليهم أثر، مقسمين groups بالعربي، كل لون بارامتر لوحده
  [ ] القدم عند y=0، الوش +Z، الرجول طولها مظبوط، مفيش أجزاء طايرة أو داخلة في بعض
  [ ] الحجم حر: الشخصية ممكن تبقى قصيرة أو طويلة زي ما الشكل محتاج. مفيش داعي تتظبط على طول شخصية المحرك القياسية
  [ ] متعملش بارامتر اسمه __hawaScale: الاستوديو بيضيفه لوحده (مقياس كلي للتكبير والتصغير)
  [ ] التصادم بيتحسب تلقائي من الشكل الحقيقي اللي build بيرجّعه، فمتعملش مكعب أو صندوق تصادم يدوي
  [ ] المفاصل pivots حقيقية وأسماءها زي القسم 4، rig.rest متسجل
  [ ] Toon + outline اختياري + وش كيوت (عيون لامعة، بق، لسان، خدود، رمش)
  [ ] وقوف/مشي/جري/قفز ناعمين ومناسبين للكائن، ومفيش new جوه animate
  [ ] مفيش scale.y بقيمة مطلقة في animate (الأعضاء المتعملة بحجم معين لازم تتضرب في الأساس)
  [ ] لو فيه modes (طيران، زحف...): كل id ليه شكل مختلف في animate، والـ id إنجليزي وصالح، ومفيش idle فيها
  [ ] الملف كامل في بلوك واحد
*/

/* ============================== 8) مثال كامل شغّال (اعمل زيه وأحسن منه بكتير) ==============================
   ده مثال صغير (كتكوت كيوت على رجلين) عشان توضيح الشكل بس — المطلوب منك أكبر وأغنى بكتير (45+ بارامتر). */
`;

  const EXAMPLE = String.raw`
function hcToonGrad(T, steps) {
  const n = steps || 3, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const v = Math.round(90 + (165 * i) / (n - 1)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  const tx = new T.DataTexture(d, n, 1, T.RGBAFormat); tx.minFilter = tx.magFilter = T.NearestFilter; tx.needsUpdate = true; return tx;
}

const HAWA_CHARACTER = {
  name: 'كتكوت كيوت (مثال)',
  version: 1,
  params: [
    { key: 'size', label: 'المقياس العام', group: 'عام', type: 'number', value: 1, min: 0.4, max: 3, step: 0.05 },
    { key: 'bodyColor', label: 'لون الجسم', group: 'الألوان', type: 'color', value: '#ffd84d' },
    { key: 'beakColor', label: 'لون المنقار والرجلين', group: 'الألوان', type: 'color', value: '#ff9a2e' },
    { key: 'chubby', label: 'التخن', group: 'الجسم', type: 'number', value: 1, min: 0.6, max: 1.6, step: 0.05 },
    { key: 'legLen', label: 'طول الرجلين', group: 'الرجلين', type: 'number', value: 0.22, min: 0.1, max: 0.5, step: 0.01 },
    { key: 'eyeSize', label: 'حجم العين', group: 'العيون', type: 'number', value: 1, min: 0.5, max: 1.8, step: 0.05 },
    { key: 'iris', label: 'لون العين', group: 'العيون', type: 'color', value: '#2b1d14' },
    { key: 'cheeks', label: 'خدود', group: 'الوش', type: 'boolean', value: true },
    { key: 'hat', label: 'على الراس', group: 'الإكسسوارات', type: 'select', options: ['none', 'tuft', 'cap'], value: 'tuft' },
    { key: 'outline', label: 'Outline كرتوني', group: 'الخامة', type: 'boolean', value: true },
    { key: 'outlineColor', label: 'لون الـ Outline', group: 'الخامة', type: 'color', value: '#2a1a10' },
    { key: 'bounce', label: 'هزة الجسم', group: 'الحركة', type: 'number', value: 1, min: 0, max: 2, step: 0.05 }
  ],
  build: function (T, P) {
    const grad = hcToonGrad(T, 3);
    const toon = c => new T.MeshToonMaterial({ color: c, gradientMap: grad });
    const M = { body: toon(P.bodyColor), beak: toon(P.beakColor), white: toon('#ffffff'), iris: new T.MeshBasicMaterial({ color: P.iris }), cheek: new T.MeshBasicMaterial({ color: '#ff8fa3', transparent: true, opacity: 0.7 }) };
    const OL = new T.MeshBasicMaterial({ color: P.outlineColor, side: T.BackSide });
    const outline = (m, w) => { if (!P.outline) return m; const o = new T.Mesh(m.geometry, OL); o.scale.setScalar(1 + (w || 0.05)); m.add(o); return m; };
    const G = { ball: new T.SphereGeometry(1, 24, 18), small: new T.SphereGeometry(1, 14, 10), leg: new T.CylinderGeometry(0.025, 0.025, 1, 8), cone: new T.ConeGeometry(1, 1, 12) };
    const mesh = (g, m, sx, sy, sz) => { const o = new T.Mesh(g, m); o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); return o; };
    const grp = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };

    const root = new T.Group(); root.scale.setScalar(P.size);
    const L = P.legLen, R = 0.32 * P.chubby;
    const hips = grp(root, 0, L + R * 0.95, 0);
    const body = outline(mesh(G.ball, M.body, R, R * 0.95, R), 0.04); hips.add(body);
    const head = grp(hips, 0, R * 0.55, 0.02);
    const eyeL = grp(head, 0.11, 0.1, R * 0.86), eyeR = grp(head, -0.11, 0.1, R * 0.86);
    [eyeL, eyeR].forEach(e => {
      const s = 0.06 * P.eyeSize;
      e.add(outline(mesh(G.small, M.white, s, s * 1.1, s * 0.6), 0.12));
      const ir = mesh(G.small, M.iris, s * 0.62, s * 0.7, s * 0.4); ir.position.z = s * 0.35; e.add(ir);
      const hl = mesh(G.small, M.white, s * 0.2); hl.position.set(s * 0.2, s * 0.25, s * 0.7); e.add(hl);
    });
    const lidL = mesh(G.small, M.body, 0.068 * P.eyeSize, 0.075 * P.eyeSize, 0.045); lidL.position.copy(eyeL.position); lidL.position.y += 0.01; lidL.userData.sy = 0.075 * P.eyeSize; lidL.scale.y = 0.001; head.add(lidL);
    const lidR = lidL.clone(); lidR.position.x = -lidL.position.x; head.add(lidR);
    const beak = outline(mesh(G.cone, M.beak, 0.06, 0.1, 0.06), 0.08); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.02, R * 1.02); head.add(beak);
    if (P.cheeks) [1, -1].forEach(sx => { const c = mesh(G.small, M.cheek, 0.045, 0.03, 0.01); c.position.set(sx * 0.19, -0.02, R * 0.8); c.lookAt(sx * 0.6, -0.02, 1.2); head.add(c); });
    if (P.hat === 'tuft') for (let i = -1; i <= 1; i++) { const f = outline(mesh(G.small, M.body, 0.03, 0.09, 0.03), 0.1); f.position.set(i * 0.04, R * 0.98, 0); f.rotation.z = -i * 0.4; head.add(f); }
    if (P.hat === 'cap') { const c = outline(mesh(G.ball, toon('#e2483c'), R * 0.62, R * 0.32, R * 0.62), 0.05); c.position.y = R * 0.82; head.add(c); const v = mesh(G.ball, toon('#e2483c'), R * 0.45, 0.02, R * 0.4); v.position.set(0, R * 0.78, R * 0.45); head.add(v); }
    const wingL = grp(hips, R * 0.95, 0.05, 0), wingR = grp(hips, -R * 0.95, 0.05, 0);
    [[wingL, 1], [wingR, -1]].forEach(([w, sx]) => { const m = outline(mesh(G.ball, M.body, 0.06, 0.16, 0.12), 0.06); m.position.set(sx * 0.03, -0.08, 0); w.add(m); });
    const hipL = grp(hips, 0.12, -R * 0.8, 0), hipR = grp(hips, -0.12, -R * 0.8, 0);
    const legs = [];
    [hipL, hipR].forEach(h => {
      const LL = L + R * 0.15 - 0.02; // من الورك لحد القدم بالظبط (القدم تحتها عند y=0)
      const lg = mesh(G.leg, M.beak, 1, LL, 1); lg.position.y = -LL / 2; h.add(lg);
      const foot = grp(h, 0, -LL, 0.03);
      foot.add(outline(mesh(G.small, M.beak, 0.06, 0.02, 0.09), 0.1));
      legs.push(foot);
    });
    const joints = { hips, head, eyeL, eyeR, lidL, lidR, wingL, wingR, hipL, hipR, footL: legs[0], footR: legs[1] };
    const rest = {}; Object.keys(joints).forEach(k => { const j = joints[k]; rest[k] = { x: j.position.x, y: j.position.y, z: j.position.z, rx: j.rotation.x, ry: j.rotation.y, rz: j.rotation.z }; });
    return { root, joints, rest, parts: { body, beak }, mats: M, sm: { run: 0, walk: 0, air: 0, blinkAt: -1, blink: 0, tmpV: new T.Vector3(), tmpL: new T.Vector3() } };
  },
  animate: function (rig, dt, s, P) {
    const J = rig.joints, R0 = rig.rest, m = rig.sm, k = Math.min(1, dt * 8), b = P.bounce;
    m.walk += ((s.moving && !s.run ? 1 : 0) - m.walk) * k;
    m.run += ((s.run ? 1 : 0) - m.run) * k;
    m.air += ((s.air ? 1 : 0) - m.air) * Math.min(1, dt * 12);
    const mv = Math.max(m.walk, m.run), ph = s.phase, amp = 0.5 * m.walk + 0.95 * m.run;
    const legA = Math.sin(ph) * amp * (1 - m.air);
    J.hipL.rotation.x = R0.hipL.rx + legA - 0.7 * m.air; J.hipR.rotation.x = R0.hipR.rx - legA - 0.7 * m.air;
    J.footL.rotation.x = -J.hipL.rotation.x * 0.8; J.footR.rotation.x = -J.hipR.rotation.x * 0.8;
    const bob = Math.abs(Math.sin(ph)) * (0.03 * m.walk + 0.06 * m.run) * b * (1 - m.air);
    const breath = Math.sin(s.t * 2.2) * 0.008 * (1 - mv);
    J.hips.position.y = R0.hips.y + bob + breath - 0.08 * s.jumpK * (1 - m.air);
    J.hips.rotation.x = R0.hips.rx + 0.2 * m.run;
    J.hips.rotation.z = Math.sin(ph) * 0.08 * mv * b;
    const flap = m.air ? Math.sin(s.t * 28) * 0.9 : Math.sin(ph) * 0.4 * mv;
    J.wingL.rotation.z = R0.wingL.rz + Math.abs(flap) + 0.3 * m.air; J.wingR.rotation.z = R0.wingR.rz - Math.abs(flap) - 0.3 * m.air;
    J.head.rotation.x = R0.head.rx + Math.sin(ph * 2) * 0.05 * mv * b + Math.sin(s.t * 1.3) * 0.03 * (1 - mv);
    if (s.lookTarget) {
      J.head.getWorldPosition(m.tmpV); m.tmpL.copy(s.lookTarget).sub(m.tmpV);
      J.head.parent.worldToLocal(m.tmpL.add(m.tmpV)); m.tmpL.sub(J.head.position);
      const yaw = Math.atan2(m.tmpL.x, m.tmpL.z); J.head.rotation.y += (Math.max(-0.6, Math.min(0.6, yaw)) - J.head.rotation.y) * Math.min(1, dt * 4);
    }
    if (m.blinkAt < 0) m.blinkAt = s.t + 2.5; /* أول رمشة بعد البناء بمسافة مش فوراً */
    if (s.t > m.blinkAt) { m.blink = 0.14; m.blinkAt = s.t + 2.5 + Math.random() * 2; }
    m.blink = Math.max(0, m.blink - dt);
    const lid = m.blink > 0 ? 1 : 0.001; J.lidL.scale.y = J.lidR.scale.y = lid * J.lidL.userData.sy;
  }
};
`;
  const VFX_RULE = `=== CREATIVE_VFX (إلزامي لأي مؤثر بصري — كل الأقسام · موبايل وكمبيوتر · أوفلاين وأونلاين) ===
ممنوع المؤثرات الجاهزة أو التقليدية: لا نسخ من مثال، لا «كرة بتكبر وتختفي»، لا شوية مكعبات/نقط عشوائية، لا وميض لون واحد.
كل مؤثر يتصمم من الصفر بإبداع مكثف ويعبّر عن الحدث والعالم بتاع اللعبة:
1) فكرة بصرية مميزة أولاً (شكل وشخصية للمؤثر)، ومختلفة عن أي مؤثر تاني في نفس المشروع.
2) طبقات كتير شغالة مع بعض: قلب المؤثر، أشكال مبنية بالكود (BufferGeometry / Shader / Canvas texture مولّدة)، جزيئات ليها سلوك (دوامة، جاذبية، تشظي، تجمّع)، أثر وذيول، موجة صدمة، إضاءة، وتأثير على المحيط.
3) مراحل زمنية: تمهيد ← انفجار/ذروة ← تفاعل ← تلاشي، بمنحنيات ناعمة (easing) وألوان متدرجة بتتغير.
4) تنوّع في كل مرة: عشوائية محسوبة في الاتجاهات والأحجام والتوقيت.
5) كفاءة: InstancedMesh أو Points، إعادة استخدام العناصر (pool)، dispose بعد الانتهاء وفي game.onStop، ومفيش إنشاء geometry/material كل فريم. على الموبايل قلّل العدد والإضاءة وحافظ على نفس الفكرة.
6) أونلاين: ابعت حدث المؤثر بس (النوع، المكان، seed) وكل جهاز يرسمه بنفسه — ممنوع تبعت الجزيئات.
لو المستخدم طلب شكل معيّن أو مؤثر بسيط صراحة، طلبه هو اللي يمشي.
`;

  window.HawaCharAutoGuide = function () {
    return RULES + EXAMPLE + '\n' + VFX_RULE + '\n/* ============================== نهاية التلقائي — اكتب طلبك تحت ==============================\n   طلبي: \n*/\n';
  };
  window.HawaCharExample = function () { return EXAMPLE; };
})();
