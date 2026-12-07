import type { Category } from "../../modules/catalog/mongoDB/product.types";

// indica a categoria correta de cada endpoint que usaremos
export interface Store {
  id: string;
  url: string;
  category: Category;
}

export const stores: Store[] = [
  {
    id: "apparel",
    url: "https://apparel.mock.shop/api",
    category: {
      slug: "moda",
      name: "Moda"
    }
  },
  {
    id: "common-circuit-ea62fe2c",
    url: "https://common-circuit-ea62fe2c.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "common-basin-50698a63",
    url: "https://common-basin-50698a63.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "common-measure-b39834d7",
    url: "https://common-measure-b39834d7.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "common-table-pantry-7bfb854a",
    url: "https://common-table-pantry-7bfb854a.mock.shop/api",
    category: {
      slug: "mercearia",
      name: "Mercearia"
    }
  },
  {
    id: "apparel-large-catalog",
    url: "https://apparel-large-catalog.mock.shop/api",
    category: {
      slug: "moda",
      name: "Moda"
    }
  },
  {
    id: "audio",
    url: "https://audio.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "everyday-circuit-8bf07174",
    url: "https://everyday-circuit-8bf07174.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "gadgets",
    url: "https://gadgets.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "input-commons-b84e31cd",
    url: "https://input-commons-b84e31cd.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "nextframe-supply-9020e132",
    url: "https://nextframe-supply-9020e132.mock.shop/api",
    category: {
      slug: "eletronicos",
      name: "Eletrônicos"
    }
  },
  {
    id: "skincare",
    url: "https://skincare.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "beauty-plus",
    url: "https://beauty-plus.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "makeup",
    url: "https://makeup.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "haircare",
    url: "https://haircare.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "grooming",
    url: "https://grooming.mock.shop/api",
    category: {
      slug: "beleza",
      name: "Beleza"
    }
  },
  {
    id: "furniture",
    url: "https://furniture.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "hardware",
    url: "https://hardware.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "home-dropship",
    url: "https://home-dropship.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "home-decor",
    url: "https://home-decor.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "bedding",
    url: "https://bedding.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "kitchen",
    url: "https://kitchen.mock.shop/api",
    category: {
      slug: "casa",
      name: "Casa"
    }
  },
  {
    id: "grocery-retail",
    url: "https://grocery-retail.mock.shop/api",
    category: {
      slug: "mercearia",
      name: "Mercearia"
    }
  }
];
