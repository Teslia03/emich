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
    city: "Україна",
  },

  // Сума передоплати для накладеного платежу (грн). Сервер бере своє значення з налаштувань хостингу.
  prepaymentUah: 200,

  // Безкоштовна доставка від цієї суми (0 = вимкнено)
  freeShippingFrom: 0,

  // Бігучий рядок угорі сайту
  announcement: {
    uk: "Оригінальний одяг з США · Доставка Новою поштою по всій Україні",
    ru: "Оригинальная одежда из США · Доставка Новой почтой по всей Украине",
  },

  // Головний банер і банери категорій. Фото замініть своїми (шлях або посилання).
  hero: {
    image: "/assets/img/placeholder-hero.svg",
    title: { uk: "Нова колекція", ru: "Новая коллекция" },
    subtitle: { uk: "Alo, Skims, Sporty & Rich та інші бренди в наявності в Україні", ru: "Alo, Skims, Sporty & Rich и другие бренды в наличии в Украине" },
    button: { uk: "Дивитися новинки", ru: "Смотреть новинки" },
    link: "/catalog?new=1",
  },

  // Образи на головній: набори товарів за артикулами з таблиці
  looks: [
    { title: { uk: "Образ для студії", ru: "Образ для студии" }, image: "/assets/img/placeholder-look.svg", articles: ["ALO-001", "ALO-002"] },
    { title: { uk: "На кожен день", ru: "На каждый день" }, image: "/assets/img/placeholder-look.svg", articles: ["SKIMS-001", "SR-001"] },
    { title: { uk: "Затишний вечір", ru: "Уютный вечер" }, image: "/assets/img/placeholder-look.svg", articles: ["SKIMS-002", "CSB-001"] },
  ],
};
