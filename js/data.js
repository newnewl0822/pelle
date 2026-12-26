const PRODUCTS = [
  {
    id: "flap-bag",
    category: "bags",
    categoryLabel: "Leather Bags",
    name: "Vegetable-Tanned Flap Bag",
    price: 210,
    currency: "EUR",
    material: "Vegetable-Tanned Cowhide · Water-Dyed",
    badge: "Featured",
    featured: true,
    cardImage: "images/bags/flap-bag/hero.webp",
    heroImage: "images/bags/flap-bag/hero.webp",
    lookbookImages: [
      { src: "images/bags/flap-bag/lookbook.webp", caption: "Vegetable-Tanned Grain in Natural Light" },
      { src: "images/bags/flap-bag/hero.webp", caption: "Hand-Carry & Crossbody Silhouette" }
    ],
    detailCards: [
      {
        image: "images/bags/flap-bag/detail-01.webp",
        title: "Concealed Magnetic Snap",
        text: "Double topstitched flap adds subtle depth; smooth magnetic opening and closing for easy access."
      },
      {
        image: "images/bags/flap-bag/detail-02.webp",
        title: "Comfortable Top Handle & Strap",
        text: "Carry by hand or wear crossbody. Double topstitching reinforces every stress point."
      },
      {
        image: "images/bags/flap-bag/detail-03.webp",
        title: "Interior & Back Security Pocket",
        text: "Main compartment, slip pockets, inner zip pocket, and back horizontal zip pocket."
      },
      {
        image: "images/bags/flap-bag/leather.webp",
        title: "2–3 Months Vegetable Tanning",
        text: "Uncoated water-dyed cowhide with natural tumbled grain that breathes and develops patina."
      }
    ],
    parameterImage: "images/bags/flap-bag/parameter.webp",
    summary: "Uncoated water-dyed vegetable-tanned leather preserving natural breathability and raw grain. Double topstitched flap with concealed magnetic closure.",
    colors: [
      { id: "elephant", name: "Elephant Grey", hex: "#7d5d3b", image: "images/bags/flap-bag/color-elephant.webp" },
      { id: "coffee",   name: "Coffee",        hex: "#3b2820", image: "images/bags/flap-bag/color-coffee.webp" },
      { id: "black",    name: "Black",         hex: "#1d1c1a", image: "images/bags/flap-bag/color-black.webp" },
      { id: "caramel",  name: "Caramel",       hex: "#9c5227", image: "images/bags/flap-bag/color-caramel.webp" },
      { id: "blue",     name: "Blue",          hex: "#354151", image: "images/bags/flap-bag/color-blue.webp" },
      { id: "green",    name: "Green",         hex: "#344934", image: "images/bags/flap-bag/color-green.webp" }
    ],
    specs: {
      "Price": "€210 EUR",
      "Primary Material": "Vegetable-Tanned Cowhide (Uncoated Water-Dyed, Natural Tumbled Grain)",
      "Raw Hide & Cycle": "Selected cattle hides; approx. 2–3 months tanning cycle followed by drum tumbling",
      "Available Colors": "Black / Coffee / Elephant Grey / Caramel / Blue / Green (6 Options)",
      "Size & Capacity": "Mini Size / Small Size — fits an 8.3-inch iPad mini and daily essentials",
      "Interior Layout": "1. Main Compartment / 2. Slip Pocket / 3. Inner Zip Pocket / 4. Back Horizontal Zip Pocket",
      "Craft Details": "Concealed magnetic snap; double topstitched flap; comfortable top handle + long shoulder strap",
      "Care Advice": "Blot moisture promptly and air-dry away from direct heat. Uncoated leather develops patina over time."
    }
  },
  {
    id: "derby-wide",
    category: "shoes",
    categoryLabel: "Leather Shoes",
    name: "Wide-Fit Leather Derby",
    price: 245,
    currency: "EUR",
    material: "Soft Polished Calfskin · Wide Comfort Last",
    badge: "Wide Last",
    featured: true,
    cardImage: "images/shoes/derby-wide/hero.webp",
    heroImage: "images/shoes/derby-wide/hero.webp",
    lookbookImages: [
      { src: "images/shoes/derby-wide/lookbook-01.webp", caption: "Smart-Casual Tailoring" },
      { src: "images/shoes/derby-wide/lookbook-02.webp", caption: "Business Formal Silhouette" }
    ],
    detailCards: [
      {
        image: "images/shoes/derby-wide/detail-01.webp",
        title: "Wide Ergonomic Last",
        text: "Generous forefoot room prevents pinching and allows natural toe splay during long standing or walking."
      },
      {
        image: "images/shoes/derby-wide/detail-02.webp",
        title: "Soft Breathable Construction",
        text: "Supple leather upper with elastic lace-tab gusset and moisture-wicking cushioned footbed."
      }
    ],
    parameterImage: null,
    summary: "Classic cap-toe derby built on a wide ergonomic comfort last. Soft leather upper with elastic lace-tab detail, breathable cushioned insole, and shock-absorbing low heel.",
    colors: [
      { id: "black",  name: "Black",        hex: "#1b1b1b", image: "images/shoes/derby-wide/hero.webp" },
      { id: "coffee", name: "Coffee Brown", hex: "#5b3620", image: "images/shoes/derby-wide/color-coffee.webp" }
    ],
    specs: {
      "Price": "€245 EUR",
      "Primary Material": "Soft Polished Calfskin / Cowhide Upper",
      "Last / Fit": "Wide ergonomic comfort last — reduces toe pressure and pinching",
      "Insole": "Soft breathable cushioned insole with moisture-wicking lining",
      "Flex Detail": "Elastic lace-tab gusset adapts naturally to instep movement",
      "Sole & Heel": "Shock-absorbing layered outsole with low stacked heel",
      "Available Colors": "Black / Coffee Brown",
      "EU Sizes": "EU 39 – 45 (true to size; wide-fit friendly)",
      "Use Case": "Business formal, smart casual, all-day walking and standing"
    }
  },
  {
    id: "leather-jacket",
    category: "clothes",
    categoryLabel: "Clothes",
    name: "Glazed Leather Zip Jacket",
    price: 420,
    currency: "EUR",
    material: "Glazed Vegetable-Tanned Cowhide",
    badge: "New",
    featured: true,
    cardImage: "images/clothes/hero.webp",
    heroImage: "images/clothes/hero.webp",
    lookbookImages: [
      { src: "images/clothes/detail-01.webp", caption: "Three Styling Silhouettes" },
      { src: "images/clothes/color-01.webp", caption: "Espresso Glazed Leather Finish" }
    ],
    detailCards: [
      {
        image: "images/clothes/color-01.webp",
        title: "Glazed Natural Grain",
        text: "Supple cowhide with a subtle waxed sheen, pointed collar, full front zip, and slanted side pockets."
      },
      {
        image: "images/clothes/detail-01.webp",
        title: "Relaxed Cropped Silhouette",
        text: "Cropped boxy cut with dropped shoulders and tab cuffs—pairs easily with skirts, tailoring, or denim."
      },
      {
        image: "images/clothes/hero.webp",
        title: "Everyday Statement Layer",
        text: "Lightweight glazed finish catches natural light while molding softly to movement."
      }
    ],
    parameterImage: null,
    summary: "Cropped glazed leather jacket with pointed collar, front zip closure, and slanted side pockets. Naturally reflective finish that softens and molds with wear.",
    colors: [
      { id: "espresso", name: "Espresso Brown", hex: "#3b2420", image: "images/clothes/color-01.webp" }
    ],
    specs: {
      "Price": "€420 EUR",
      "Primary Material": "Glazed Vegetable-Tanned Cowhide",
      "Silhouette": "Cropped boxy fit · Dropped shoulder",
      "Collar & Closure": "Pointed collar · Full front metal zip",
      "Pockets": "Two slanted side welt pockets",
      "Cuffs & Hem": "Button-tab cuffs · Adjustable waist tabs",
      "Available Colors": "Espresso Brown",
      "Sizes": "S / M / L",
      "Care Advice": "Wipe with soft dry cloth; avoid prolonged moisture and direct heat"
    }
  } 
];