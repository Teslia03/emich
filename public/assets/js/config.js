// Налаштування магазину. Тут можна міняти контакти, мови та тексти банерів.
window.EMICH_CONFIG = {
  storeName: "Emich Store",
  currency: "₴",

  // Мови сайту. Щоб увімкнути російську, додайте "ru": ["uk", "ru"]
  languages: ["uk"],
  defaultLanguage: "uk",

  contacts: {
    phone: "+380 00 000 00 00", // TODO: ваш номер
    email: "hello@emichstore.com.ua", // TODO: ваша пошта
    instagram: "emich_store",
    telegram: "", // наприклад "emich_store"
    tiktok: "", // наприклад "emich_store"
    city: "Україна",
  },

  // Сума передоплати для накладеного платежу (грн). Сервер бере своє значення з налаштувань хостингу.
  prepaymentUah: 200,

  // Безкоштовна доставка від цієї суми (0 = вимкнено)
  freeShippingFrom: 0,

  // Бігучий рядок угорі сайту
  announcement: {
    uk: "Тільки оригінал · Доставка Новою поштою по всій Україні",
    ru: "Только оригинал · Доставка Новой почтой по всей Украине",
  },

  // Слайдер на головній. image — ваше фото (шлях або посилання); якщо порожньо, беремо фото товарів бренду.
  heroSlides: [
    { brand: "Skims", image: "", title: { uk: "Нова колекція Skims", ru: "Новая коллекция Skims" }, caption: { uk: "База на кожен день", ru: "База на каждый день" }, button: { uk: "Дивитися Skims", ru: "Смотреть Skims" }, link: "/catalog?brand=skims" },
    { brand: "Alo", image: "", title: { uk: "Alo для студії і міста", ru: "Alo для студии и города" }, caption: { uk: "Легінси, бра і худі", ru: "Леггинсы, бра и худи" }, button: { uk: "Дивитися Alo", ru: "Смотреть Alo" }, link: "/catalog?brand=alo" },
    { brand: "Sporty & Rich", image: "", title: { uk: "Sporty & Rich", ru: "Sporty & Rich" }, caption: { uk: "Затишна класика", ru: "Уютная классика" }, button: { uk: "Дивитися", ru: "Смотреть" }, link: "/catalog?brand=sporty-and-rich" },
  ],

  // «Як носять» на головній: фото образу і річ з каталогу (id товару — кінець адреси сторінки товару після ?id=).
  // x і y — де стоїть крапка на фото, у відсотках. Якщо список порожній, беремо фото товарів.
  looks: [],

  // Instagram на головній: до 6 ваших фото (шлях або посилання). Якщо порожньо, показуємо фото товарів.
  instagramPhotos: [],
};
