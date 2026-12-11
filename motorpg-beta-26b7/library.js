const MODELS=[
  {
    "type": "city",
    "slot": "helmet",
    "name": "Arai Quantic",
    "shape": "Светлый дорожный интеграл",
    "url": "https://www.araihelmet.eu/storage/uploads/collections/277/en/factsheet-quantic-2021-eng-lr.pdf"
  },
  {
    "type": "city",
    "slot": "jacket",
    "name": "REV’IT! Bison 2 H2O",
    "shape": "Синяя моторубашка",
    "url": "https://revitsport.com/products/en-motorcycle-riding-shirts-bison-2-h2o-dark-navy"
  },
  {
    "type": "city",
    "slot": "gloves",
    "name": "FIVE RSX",
    "shape": "Короткие городские",
    "url": "https://five-gloves.com/en/catalog/motorcycle/street/street_sport/rsx/"
  },
  {
    "type": "city",
    "slot": "pants",
    "name": "REV’IT! Philly 3 LF",
    "shape": "Прямые синие мотоджинсы",
    "url": "https://revitsport.com/products/en-motorcycle-jeans-philly-3-lf-medium-blue-used"
  },
  {
    "type": "city",
    "slot": "boots",
    "name": "TCX Street 3 WP",
    "shape": "Городские мотокеды",
    "url": "https://www.tcxboots.com/gb/en/street-3-wp---black-white-2017700063622.html"
  },
  {
    "type": "sport",
    "slot": "helmet",
    "name": "SHOEI XR-1100 Symmetry TC-5",
    "shape": "Тёмный спортивный интеграл",
    "url": "https://commons.wikimedia.org/wiki/File:SHOEI_XR_1100_Symmetry_TC-5.jpg",
    "photo": "photo-shoei",
    "author": "Malsa",
    "license": "CC BY-SA 1.0",
    "licenseURL": "https://creativecommons.org/licenses/by-sa/1.0/"
  },
  {
    "type": "sport",
    "slot": "jacket",
    "name": "Rebelhorn Vandal II",
    "shape": "Чёрно-красная спортивная кожа",
    "url": "https://rebelhorn.com/products/vandal-2-motorcycle-leather-jacket-red"
  },
  {
    "type": "sport",
    "slot": "gloves",
    "name": "FIVE RFX1 EVO",
    "shape": "Спортивные с длинной манжетой",
    "url": "https://five-gloves.com/en/catalog/motorcycle/racing/racing_performance/rfx1-evo/"
  },
  {
    "type": "sport",
    "slot": "pants",
    "name": "REV’IT! Apex",
    "shape": "Чёрная кожа со слайдерами",
    "url": "https://revitsport.com/products/en-motorcycle-pants-apex-black"
  },
  {
    "type": "sport",
    "slot": "boots",
    "name": "TCX S-TR1 WP",
    "shape": "Высокие спортивные мотоботы",
    "url": "https://www.tcxboots.com/gb/en/s-tr1-wp-mens-waterproof-motorcycle-boots---black-20179T7671W001.html"
  },
  {
    "type": "tour",
    "slot": "helmet",
    "name": "Arai Tour-X5",
    "shape": "Светлый шлем с козырьком",
    "url": "https://www.araihelmet.eu/en/collection/detail/tour-x5"
  },
  {
    "type": "tour",
    "slot": "jacket",
    "name": "REV’IT! Sand 4 H2O",
    "shape": "Светлая удлинённая туристическая",
    "url": "https://www.sportsbikeshop.co.uk/motorcycle_parts/content_prod/512500"
  },
  {
    "type": "tour",
    "slot": "gloves",
    "name": "FIVE TFX1 GTX",
    "shape": "Туристические с длинной манжетой",
    "url": "https://five-gloves.com/en/catalog/motorcycle/trail-adventure/tfx1-gtx/"
  },
  {
    "type": "tour",
    "slot": "pants",
    "name": "REV’IT! Sand 4 H2O",
    "shape": "Тёмный туристический текстиль",
    "url": "https://revitsport.com/products/en-motorcycle-pants-sand-4-h2o-black"
  },
  {
    "type": "tour",
    "slot": "boots",
    "name": "Forma Adventure",
    "shape": "Коричневые высокие с пряжками",
    "url": "https://www.forma-usa.com/products/adventure-brown"
  },
  {
    "type": "sport",
    "slot": "helmet",
    "name": "AGV X-Vent R (Q3)",
    "shape": "Тёмный спортивный интеграл",
    "url": "https://commons.wikimedia.org/wiki/File:AGVHelmet.JPG",
    "photo": "photo-agv",
    "author": "Stu Clayton",
    "license": "CC BY 3.0",
    "licenseURL": "https://creativecommons.org/licenses/by/3.0/"
  },
  {
    "type": "city",
    "slot": "gloves",
    "name": "REV’IT! Mosca 2",
    "shape": "Короткие городские",
    "url": "https://revitsport.com/products/en-motorcycles-gloves-Mosca-2-Black"
  },
  {
    "slot": "jacket",
    "name": "LS2 Apex",
    "type": "sport",
    "shape": "Типовой силуэт спортивной куртки"
  },
  {
    "slot": "gloves",
    "name": "FIVE RFX1",
    "type": "sport",
    "shape": "Длинная спортивная манжета"
  },
  {
    "slot": "gloves",
    "name": "Held Sambia",
    "type": "city",
    "shape": "Короткая манжета"
  },
  {
    "slot": "pants",
    "name": "LS2 MP156 Travel",
    "type": "tour",
    "shape": "Туристические штаны"
  }
];
const PATCHES={"helmet-city": [394, 22, 128, 155], "jacket-city": [274, 136, 307, 358], "gloves-city": [270, 476, 294, 130], "pants-city": [256, 427, 310, 482], "boots-city": [204, 881, 299, 98], "helmet-sport": [372, 20, 149, 158], "jacket-sport-short": [273, 126, 310, 368], "jacket-sport": [273, 126, 310, 368], "gloves-sport": [265, 436, 308, 162], "pants-sport": [251, 427, 276, 478], "boots-sport": [204, 789, 299, 190], "helmet-tour": [382, 21, 155, 159], "jacket-tour-short": [266, 127, 322, 379], "jacket-tour": [266, 127, 322, 379], "gloves-tour": [263, 441, 317, 166], "pants-tour": [244, 427, 278, 478], "boots-tour": [204, 811, 299, 168]};
