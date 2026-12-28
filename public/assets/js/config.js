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
    button: { uk: "Перейти до каталогу", ru: "Перейти в каталог" },
    link: "/catalog",
  },

  // Образи на головній: набори товарів за артикулами з таблиці
  looks: [
    { title: { uk: "Образ для студії", ru: "Образ для студии" }, image: "/assets/img/placeholder-look.svg", articles: ["alo-airbrush-heart-throb-bra-black-white", "alo-airbrush-7-8-high-waist-heart-throb-legging-black-white"] },
    { title: { uk: "На кожен день", ru: "На каждый день" }, image: "/assets/img/placeholder-look.svg", articles: ["sporty-and-rich-yale-classic-zip-hoodie-heather-gray-navy", "sporty-and-rich-yale-classic-wide-sweatpant-heather-gray-navy"] },
    { title: { uk: "Затишний вечір", ru: "Уютный вечер" }, image: "/assets/img/placeholder-look.svg", articles: ["skims-cotton-fleece-classic-zip-up-hoodie-onyx", "skims-cotton-fleece-classic-straight-leg-pant-onyx"] },
  ],
};
