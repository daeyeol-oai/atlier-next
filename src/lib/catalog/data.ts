import type { CatalogProduct } from "./types";

const diningImage = "/images/quiet-monograph-dining-hero.png";
const sofaImage = "/images/quiet-monograph-sofa.png";
const chairImage = "/images/quiet-monograph-oak-wishbone-chair.png";
const daybedImage = "/images/quiet-monograph-oak-daybed.png";
const sideboardImage = "/images/quiet-monograph-sideboard.png";
const lampImage = "/images/quiet-monograph-washi-floor-lamp.png";

export const catalogProducts: CatalogProduct[] = [
  {
    id: "prd_disc_table",
    slug: "disc-dining-table",
    sku: "ATL-TBL-DISC-220-OAK",
    category: "tables",
    materialIds: ["solid-oak", "natural-oil"],
    material: ["Solid oak", "Natural oil"],
    priceCents: 265000,
    currency: "USD",
    image: diningImage,
    gallery: [diningImage, chairImage],
    imageAlt: "Oval oak dining table in a quiet cream room",
    dimensions: "W 220 × D 105 × H 74 cm",
    dimensionsSpec: { widthCm: 220, depthCm: 105, heightCm: 74 },
    leadTime: "6–8 weeks",
    stock: 8,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-01T09:00:00.000Z",
    translations: {
      en: {
        name: "Disc Dining Table",
        subtitle: "Solid oak · Seats six",
        description:
          "A generous oval table resolved with a single sculptural base and a softened edge, made for long, unhurried meals.",
        story:
          "Built in small runs from character-grade oak, Disc is finished by hand with a low-sheen natural oil that lets the grain deepen over time.",
        imageAlt: "Oval solid-oak dining table in a quiet cream dining room",
        material: ["Solid oak", "Natural oil"],
        dimensions: "W 220 × D 105 × H 74 cm",
        leadTime: "Made to order · 6–8 weeks",
        care: "Dust with a dry cloth and refresh with clear furniture oil as needed.",
        seoTitle: "Disc Solid Oak Dining Table | ATLIER",
        seoDescription:
          "A sculptural six-seat oval dining table handcrafted from solid oak and finished with natural oil.",
      },
      ko: {
        name: "디스크 다이닝 테이블",
        subtitle: "솔리드 오크 · 6인용",
        description:
          "하나의 조형적인 베이스와 부드럽게 다듬은 가장자리가 느긋한 식사 시간을 만드는 넉넉한 타원형 테이블입니다.",
        story:
          "결이 살아 있는 오크로 소량 제작하고, 시간이 지날수록 목재의 표정이 깊어지는 무광 천연 오일로 손마감했습니다.",
        imageAlt: "차분한 크림색 다이닝룸에 놓인 타원형 솔리드 오크 식탁",
        material: ["솔리드 오크", "천연 오일"],
        dimensions: "너비 220 × 깊이 105 × 높이 74 cm",
        leadTime: "주문 제작 · 6–8주",
        care: "마른 천으로 먼지를 닦고 필요할 때 투명 가구 오일로 관리하세요.",
        seoTitle: "디스크 솔리드 오크 다이닝 테이블 | ATLIER",
        seoDescription:
          "솔리드 오크를 수작업으로 완성하고 천연 오일로 마감한 조형적인 6인용 타원 테이블입니다.",
      },
      zh: {
        name: "圆盘餐桌",
        subtitle: "实心橡木 · 六人座",
        description:
          "宽阔的椭圆桌面、雕塑感底座与柔和边缘，为从容而漫长的用餐时光而生。",
        story:
          "精选纹理自然的橡木小批量制作，以低光泽天然木油手工完成，让木纹随时间愈发深润。",
        imageAlt: "安静米白餐厅中的椭圆形实心橡木餐桌",
        material: ["实心橡木", "天然木油"],
        dimensions: "宽 220 × 深 105 × 高 74 cm",
        leadTime: "按单制作 · 6–8 周",
        care: "使用干布除尘，并按需以透明家具木油养护。",
        seoTitle: "圆盘实心橡木餐桌 | ATLIER",
        seoDescription:
          "以实心橡木手工打造、天然木油完成的雕塑感六人椭圆餐桌。",
      },
    },
  },
  {
    id: "prd_kiso_sofa",
    slug: "kiso-linen-sofa",
    sku: "ATL-SOF-KISO-228-IVY",
    category: "seating",
    materialIds: ["belgian-linen", "solid-oak"],
    material: ["Belgian linen", "Solid oak"],
    priceCents: 290000,
    currency: "USD",
    image: sofaImage,
    gallery: [sofaImage, sideboardImage],
    imageAlt: "Low ivory linen sofa with an exposed oak frame",
    dimensions: "W 228 × D 92 × H 73 cm",
    dimensionsSpec: { widthCm: 228, depthCm: 92, heightCm: 73 },
    leadTime: "8–10 weeks",
    stock: 4,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-02T09:00:00.000Z",
    translations: {
      en: {
        name: "Kiso Linen Sofa",
        subtitle: "Washed linen · Oak frame",
        description:
          "Low, composed seating with feather-soft cushions held by a precise oak frame. Quiet in profile, generous in comfort.",
        story:
          "The linen cover is woven in Belgium and designed to relax with use. Every load-bearing joint is pinned and finished by hand.",
        imageAlt: "Low ivory Belgian-linen sofa with an exposed oak frame",
        material: ["Belgian linen", "Solid oak", "Natural latex"],
        dimensions: "W 228 × D 92 × H 73 cm",
        leadTime: "Made to order · 8–10 weeks",
        care: "Vacuum gently and dry-clean removable covers only.",
        seoTitle: "Kiso Belgian Linen Sofa | ATLIER",
        seoDescription:
          "A low ivory sofa with washed Belgian linen, feather-soft cushioning and an exposed solid-oak frame.",
      },
      ko: {
        name: "키소 리넨 소파",
        subtitle: "워시드 리넨 · 오크 프레임",
        description:
          "정교한 오크 프레임이 깃털처럼 부드러운 쿠션을 받치는 낮고 단정한 소파입니다. 절제된 실루엣에 넉넉한 편안함을 담았습니다.",
        story:
          "벨기에에서 직조한 리넨 커버는 사용할수록 자연스럽게 길들여집니다. 하중을 받는 모든 결구는 손으로 고정하고 마감합니다.",
        imageAlt: "오크 프레임이 드러난 낮은 아이보리 벨기에 리넨 소파",
        material: ["벨기에 리넨", "솔리드 오크", "천연 라텍스"],
        dimensions: "너비 228 × 깊이 92 × 높이 73 cm",
        leadTime: "주문 제작 · 8–10주",
        care: "약한 세기로 먼지를 흡입하고 분리형 커버는 드라이클리닝하세요.",
        seoTitle: "키소 벨기에 리넨 소파 | ATLIER",
        seoDescription:
          "워시드 벨기에 리넨과 부드러운 쿠션, 솔리드 오크 프레임으로 완성한 낮은 아이보리 소파입니다.",
      },
      zh: {
        name: "木曾亚麻沙发",
        subtitle: "水洗亚麻 · 橡木框架",
        description:
          "低矮克制的轮廓，以精准橡木框架承托柔软坐垫，安静而舒适。",
        story:
          "比利时织造的亚麻套会随使用逐渐柔和。所有承重榫接均由工匠手工固定与打磨。",
        imageAlt: "外露橡木框架的低矮象牙色比利时亚麻沙发",
        material: ["比利时亚麻", "实心橡木", "天然乳胶"],
        dimensions: "宽 228 × 深 92 × 高 73 cm",
        leadTime: "按单制作 · 8–10 周",
        care: "轻柔吸尘，可拆卸布套仅限干洗。",
        seoTitle: "木曾比利时亚麻沙发 | ATLIER",
        seoDescription:
          "以水洗比利时亚麻、柔软坐垫和外露实心橡木框架完成的低矮象牙色沙发。",
      },
    },
  },
  {
    id: "prd_hida_chair",
    slug: "hida-cord-chair",
    sku: "ATL-CHR-HIDA-OAK-NAT",
    category: "seating",
    materialIds: ["solid-oak", "paper-cord"],
    material: ["Solid oak", "Paper cord"],
    priceCents: 67000,
    currency: "USD",
    image: chairImage,
    gallery: [chairImage, diningImage],
    imageAlt: "Sculptural oak chair with a woven paper-cord seat",
    dimensions: "W 56 × D 53 × H 76 cm",
    dimensionsSpec: { widthCm: 56, depthCm: 53, heightCm: 76 },
    leadTime: "2–3 weeks",
    stock: 18,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-03T09:00:00.000Z",
    translations: {
      en: {
        name: "Hida Cord Chair",
        subtitle: "Paper cord · Oak",
        description:
          "A continuous steam-bent backrest meets a hand-woven seat in a chair that feels familiar from every angle.",
        story:
          "Each seat takes more than one hundred metres of natural paper cord, woven under tension for a supportive surface that softens with use.",
        imageAlt: "Sculptural solid-oak chair with a hand-woven paper-cord seat",
        material: ["Solid oak", "Natural paper cord"],
        dimensions: "W 56 × D 53 × H 76 cm",
        leadTime: "In stock · Ships in 2–3 weeks",
        care: "Wipe timber dry and remove surface dust from the weave with a soft brush.",
        seoTitle: "Hida Oak and Paper Cord Chair | ATLIER",
        seoDescription:
          "A steam-bent solid-oak dining chair with a supportive hand-woven natural paper-cord seat.",
      },
      ko: {
        name: "히다 코드 체어",
        subtitle: "페이퍼 코드 · 오크",
        description:
          "증기로 휜 하나의 등받이와 수작업으로 엮은 좌판이 만나 어느 각도에서도 편안한 인상을 줍니다.",
        story:
          "한 좌판에 100미터가 넘는 천연 페이퍼 코드를 일정한 장력으로 엮어, 사용할수록 부드러워지는 탄탄한 착석감을 만듭니다.",
        imageAlt: "천연 페이퍼 코드 좌판을 손으로 엮은 조형적인 솔리드 오크 체어",
        material: ["솔리드 오크", "천연 페이퍼 코드"],
        dimensions: "너비 56 × 깊이 53 × 높이 76 cm",
        leadTime: "재고 보유 · 2–3주 내 발송",
        care: "목재는 마른 천으로 닦고 직조면은 부드러운 솔로 먼지를 제거하세요.",
        seoTitle: "히다 오크 페이퍼 코드 체어 | ATLIER",
        seoDescription:
          "증기로 휜 솔리드 오크 프레임과 수작업 천연 페이퍼 코드 좌판으로 완성한 다이닝 체어입니다.",
      },
      zh: {
        name: "飞驒纸绳椅",
        subtitle: "纸绳 · 橡木",
        description:
          "连续蒸汽弯曲靠背与手工编织座面相接，从任何角度都自然亲切。",
        story:
          "每张座面使用超过一百米天然纸绳，在稳定张力下编织，支撑扎实，并会随使用逐渐柔软。",
        imageAlt: "配手工编织天然纸绳座面的雕塑感实心橡木椅",
        material: ["实心橡木", "天然纸绳"],
        dimensions: "宽 56 × 深 53 × 高 76 cm",
        leadTime: "现货 · 2–3 周内发货",
        care: "木材以干布擦拭，编织面用软刷清除浮尘。",
        seoTitle: "飞驒橡木纸绳椅 | ATLIER",
        seoDescription:
          "采用蒸汽弯曲实心橡木与手工天然纸绳座面的舒适餐椅。",
      },
    },
  },
  {
    id: "prd_minna_daybed",
    slug: "minna-oak-daybed",
    sku: "ATL-DAY-MINNA-198-OAT",
    category: "seating",
    materialIds: ["solid-oak", "textured-linen", "natural-latex"],
    material: ["Solid oak", "Textured linen", "Natural latex"],
    priceCents: 225000,
    currency: "USD",
    image: daybedImage,
    gallery: [daybedImage, sofaImage],
    imageAlt: "Minimal oak daybed with an oatmeal linen cushion",
    dimensions: "W 198 × D 82 × H 58 cm",
    dimensionsSpec: { widthCm: 198, depthCm: 82, heightCm: 58 },
    leadTime: "6–8 weeks",
    stock: 6,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-04T09:00:00.000Z",
    translations: {
      en: {
        name: "Minna Oak Daybed",
        subtitle: "Oatmeal linen · Oak",
        description:
          "An architectural daybed for reading, resting and making a room feel open. The bolster can be placed at either end.",
        story:
          "Minna borrows the economy of a timber bench and adds a deep, resilient natural-latex cushion wrapped in textured linen.",
        imageAlt: "Minimal solid-oak daybed with an oatmeal textured-linen cushion",
        material: ["Solid oak", "Textured linen", "Natural latex"],
        dimensions: "W 198 × D 82 × H 58 cm",
        leadTime: "Made to order · 6–8 weeks",
        care: "Vacuum the cushion gently and wipe the frame with a dry, soft cloth.",
        seoTitle: "Minna Oak and Linen Daybed | ATLIER",
        seoDescription:
          "An architectural solid-oak daybed with an oatmeal linen natural-latex cushion and movable bolster.",
      },
      ko: {
        name: "민나 오크 데이베드",
        subtitle: "오트밀 리넨 · 오크",
        description:
          "독서와 휴식에 어울리며 공간을 여유롭게 만드는 건축적인 데이베드입니다. 볼스터는 양쪽 어디에나 놓을 수 있습니다.",
        story:
          "목재 벤치의 간결함에 탄력 있는 천연 라텍스 쿠션과 질감 있는 리넨을 더했습니다.",
        imageAlt: "오트밀 컬러 텍스처 리넨 쿠션을 올린 미니멀한 솔리드 오크 데이베드",
        material: ["솔리드 오크", "텍스처 리넨", "천연 라텍스"],
        dimensions: "너비 198 × 깊이 82 × 높이 58 cm",
        leadTime: "주문 제작 · 6–8주",
        care: "쿠션은 약한 세기로 먼지를 흡입하고 프레임은 부드러운 마른 천으로 닦으세요.",
        seoTitle: "민나 오크 리넨 데이베드 | ATLIER",
        seoDescription:
          "오트밀 리넨 천연 라텍스 쿠션과 이동식 볼스터를 갖춘 건축적인 솔리드 오크 데이베드입니다.",
      },
      zh: {
        name: "敏纳橡木日床",
        subtitle: "燕麦色亚麻 · 橡木",
        description:
          "适合阅读与休憩的建筑感日床，让空间保持开放；圆柱靠枕可自由置于两端。",
        story:
          "它借鉴木长凳的节制结构，加入深厚而有弹性的天然乳胶垫，并覆以肌理亚麻。",
        imageAlt: "铺有燕麦色肌理亚麻软垫的极简实心橡木日床",
        material: ["实心橡木", "肌理亚麻", "天然乳胶"],
        dimensions: "宽 198 × 深 82 × 高 58 cm",
        leadTime: "按单制作 · 6–8 周",
        care: "轻柔吸尘软垫，并用柔软干布擦拭框架。",
        seoTitle: "敏纳橡木亚麻日床 | ATLIER",
        seoDescription:
          "配燕麦色亚麻天然乳胶软垫与可移动圆枕的建筑感实心橡木日床。",
      },
    },
  },
  {
    id: "prd_tono_sideboard",
    slug: "tono-sideboard",
    sku: "ATL-STO-TONO-210-SMK",
    category: "storage",
    materialIds: ["smoked-oak", "natural-oil"],
    material: ["Smoked oak", "Natural oil"],
    priceCents: 318000,
    currency: "USD",
    image: sideboardImage,
    gallery: [sideboardImage, lampImage],
    imageAlt: "Long smoked-oak sideboard against a limewashed wall",
    dimensions: "W 210 × D 48 × H 72 cm",
    dimensionsSpec: { widthCm: 210, depthCm: 48, heightCm: 72 },
    leadTime: "8–10 weeks",
    stock: 3,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-05T09:00:00.000Z",
    translations: {
      en: {
        name: "Tono Sideboard",
        subtitle: "Smoked oak · Four doors",
        description:
          "Long, low storage with quiet shadow-line pulls and an uninterrupted run of richly figured smoked oak.",
        story:
          "Behind four flush doors, adjustable shelves and cable routes make Tono equally suited to tableware, books or media.",
        imageAlt: "Long smoked-oak four-door sideboard against a limewashed wall",
        material: ["Smoked oak", "Natural oil", "Blackened steel"],
        dimensions: "W 210 × D 48 × H 72 cm",
        leadTime: "Made to order · 8–10 weeks",
        care: "Use a soft dry cloth; avoid silicone polishes and prolonged direct sunlight.",
        seoTitle: "Tono Smoked Oak Sideboard | ATLIER",
        seoDescription:
          "A long four-door smoked-oak sideboard with adjustable shelving and discreet cable management.",
      },
      ko: {
        name: "토노 사이드보드",
        subtitle: "스모크드 오크 · 4도어",
        description:
          "고요한 섀도 라인 손잡이와 짙은 스모크드 오크 결이 길게 이어지는 낮은 수납장입니다.",
        story:
          "네 개의 플러시 도어 안에 높이 조절 선반과 케이블 경로를 두어 식기, 책, 미디어 기기를 모두 수납할 수 있습니다.",
        imageAlt: "라임워시 벽 앞에 놓인 긴 스모크드 오크 4도어 사이드보드",
        material: ["스모크드 오크", "천연 오일", "블랙 스틸"],
        dimensions: "너비 210 × 깊이 48 × 높이 72 cm",
        leadTime: "주문 제작 · 8–10주",
        care: "부드러운 마른 천을 사용하고 실리콘 광택제와 장시간 직사광선을 피하세요.",
        seoTitle: "토노 스모크드 오크 사이드보드 | ATLIER",
        seoDescription:
          "높이 조절 선반과 정돈된 케이블 경로를 갖춘 긴 4도어 스모크드 오크 사이드보드입니다.",
      },
      zh: {
        name: "东浓边柜",
        subtitle: "烟熏橡木 · 四门",
        description:
          "修长低矮的储物柜，以安静的阴影拉手与连续烟熏橡木纹理呈现。",
        story:
          "四扇齐平柜门后设可调层板与走线孔，可从容收纳餐具、书籍或影音设备。",
        imageAlt: "石灰洗墙面前的修长烟熏橡木四门边柜",
        material: ["烟熏橡木", "天然木油", "发黑钢材"],
        dimensions: "宽 210 × 深 48 × 高 72 cm",
        leadTime: "按单制作 · 8–10 周",
        care: "使用柔软干布，避免硅质抛光剂与长时间阳光直射。",
        seoTitle: "东浓烟熏橡木边柜 | ATLIER",
        seoDescription:
          "配可调层板与隐蔽走线设计的修长四门烟熏橡木边柜。",
      },
    },
  },
  {
    id: "prd_akari_lamp",
    slug: "akari-washi-floor-lamp",
    sku: "ATL-LGT-AKARI-142-WHI",
    category: "lighting",
    materialIds: ["washi-paper", "dark-bronze"],
    material: ["Washi paper", "Dark bronze"],
    priceCents: 98000,
    currency: "USD",
    image: lampImage,
    gallery: [lampImage, sideboardImage],
    imageAlt: "Hand-folded washi-paper floor lamp on an oak plinth",
    dimensions: "W 42 × D 36 × H 142 cm",
    dimensionsSpec: { widthCm: 42, depthCm: 36, heightCm: 142 },
    leadTime: "3–4 weeks",
    stock: 12,
    status: "published",
    featured: true,
    newArrival: false,
    updatedAt: "2026-06-06T09:00:00.000Z",
    translations: {
      en: {
        name: "Akari Washi Lamp",
        subtitle: "Washi paper · Bronze",
        description:
          "A soft column of hand-folded paper that gives off an even, intimate glow without disappearing into the room.",
        story:
          "Fibrous washi is folded over a slender bronze frame by hand. The dimmable warm LED is replaceable and rated for 25,000 hours.",
        imageAlt: "Hand-folded washi-paper floor lamp glowing on an oak plinth",
        material: ["Washi paper", "Dark bronze", "Oak"],
        dimensions: "W 42 × D 36 × H 142 cm",
        leadTime: "In stock · Ships in 3–4 weeks",
        care: "Dust with a clean, soft brush and keep away from moisture.",
        seoTitle: "Akari Washi Paper Floor Lamp | ATLIER",
        seoDescription:
          "A sculptural hand-folded washi floor lamp on a dark-bronze frame with a replaceable warm LED.",
      },
      ko: {
        name: "아카리 와시 램프",
        subtitle: "와시 페이퍼 · 브론즈",
        description:
          "손으로 접은 종이 기둥이 공간 속 존재감을 유지하면서도 고르고 친밀한 빛을 냅니다.",
        story:
          "섬유질 와시를 가느다란 브론즈 프레임 위에 손으로 접었습니다. 밝기 조절이 가능한 온백색 LED는 교체할 수 있습니다.",
        imageAlt: "오크 받침 위에서 빛나는 수작업 와시 페이퍼 플로어 램프",
        material: ["와시 페이퍼", "다크 브론즈", "오크"],
        dimensions: "너비 42 × 깊이 36 × 높이 142 cm",
        leadTime: "재고 보유 · 3–4주 내 발송",
        care: "깨끗하고 부드러운 솔로 먼지를 털고 습기를 피하세요.",
        seoTitle: "아카리 와시 페이퍼 플로어 램프 | ATLIER",
        seoDescription:
          "다크 브론즈 프레임과 교체형 온백색 LED를 갖춘 조형적인 수작업 와시 플로어 램프입니다.",
      },
      zh: {
        name: "明纸落地灯",
        subtitle: "和纸 · 青铜",
        description:
          "手工折叠的纸柱散发均匀亲密的光线，同时保有克制的雕塑感。",
        story:
          "纤维和纸由手工覆折于纤细青铜框架上。可调光暖色 LED 可更换，额定寿命为 25,000 小时。",
        imageAlt: "在橡木底座上发出柔光的手工折叠和纸落地灯",
        material: ["和纸", "深色青铜", "橡木"],
        dimensions: "宽 42 × 深 36 × 高 142 cm",
        leadTime: "现货 · 3–4 周内发货",
        care: "使用洁净软刷除尘，并远离潮湿环境。",
        seoTitle: "明纸和纸落地灯 | ATLIER",
        seoDescription:
          "以深色青铜框架和可更换暖光 LED 完成的雕塑感手工折叠和纸落地灯。",
      },
    },
  },
  {
    id: "prd_seki_coffee_table",
    slug: "seki-low-table",
    sku: "ATL-TBL-SEKI-120-OAK",
    category: "tables",
    materialIds: ["solid-oak", "natural-oil"],
    material: ["Solid oak", "Natural oil"],
    priceCents: 142000,
    currency: "USD",
    image: diningImage,
    gallery: [diningImage, sofaImage],
    imageAlt: "Low oval oak table in a softly lit cream interior",
    dimensions: "W 120 × D 68 × H 34 cm",
    dimensionsSpec: { widthCm: 120, depthCm: 68, heightCm: 34 },
    leadTime: "5–7 weeks",
    stock: 7,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T09:00:00.000Z",
    translations: {
      en: {
        name: "Seki Low Table",
        subtitle: "Solid oak · Soft oval",
        description:
          "A low table with a generous oval plane and inward-set base, designed to hold a room without crowding it.",
        story:
          "Seki is cut from wide oak boards selected for calm, continuous grain, then eased by hand along every edge.",
        imageAlt: "Low oval solid-oak table in a softly lit cream interior",
        material: ["Solid oak", "Natural oil"],
        dimensions: "W 120 × D 68 × H 34 cm",
        leadTime: "Made to order · 5–7 weeks",
        care: "Use coasters and wipe spills immediately with a clean, slightly damp cloth.",
        seoTitle: "Seki Solid Oak Low Table | ATLIER",
        seoDescription:
          "A softened oval solid-oak coffee table with an inward-set sculptural base and hand-oiled finish.",
      },
      ko: {
        name: "세키 로우 테이블",
        subtitle: "솔리드 오크 · 부드러운 타원",
        description:
          "넉넉한 타원형 상판과 안쪽으로 물린 베이스가 공간을 답답하게 만들지 않으면서 중심을 잡아주는 낮은 테이블입니다.",
        story:
          "차분하고 연속적인 결을 가진 넓은 오크 판재를 골라 모든 가장자리를 손으로 부드럽게 다듬었습니다.",
        imageAlt: "은은한 크림색 인테리어에 놓인 낮은 타원형 솔리드 오크 테이블",
        material: ["솔리드 오크", "천연 오일"],
        dimensions: "너비 120 × 깊이 68 × 높이 34 cm",
        leadTime: "주문 제작 · 5–7주",
        care: "코스터를 사용하고 액체를 흘리면 깨끗한 젖은 천으로 바로 닦으세요.",
        seoTitle: "세키 솔리드 오크 로우 테이블 | ATLIER",
        seoDescription:
          "안쪽으로 물린 조형적 베이스와 수작업 오일 마감이 돋보이는 부드러운 타원형 솔리드 오크 커피 테이블입니다.",
      },
      zh: {
        name: "关低桌",
        subtitle: "实心橡木 · 柔和椭圆",
        description:
          "宽阔椭圆桌面与内收底座安静地稳住空间，同时保持通透。",
        story:
          "选用纹理平静连贯的宽幅橡木板，所有边缘均由手工柔化打磨。",
        imageAlt: "柔光米白空间中的低矮椭圆实心橡木桌",
        material: ["实心橡木", "天然木油"],
        dimensions: "宽 120 × 深 68 × 高 34 cm",
        leadTime: "按单制作 · 5–7 周",
        care: "请使用杯垫，液体溅出后立即以微湿净布擦拭。",
        seoTitle: "关实心橡木低桌 | ATLIER",
        seoDescription:
          "采用内收雕塑感底座与手工木油完成的柔和椭圆实心橡木茶几。",
      },
    },
  },
  {
    id: "prd_nagi_lounge_chair",
    slug: "nagi-lounge-chair",
    sku: "ATL-CHR-NAGI-OAK-FLX",
    category: "seating",
    materialIds: ["solid-oak", "flax-canvas"],
    material: ["Solid oak", "Flax canvas"],
    priceCents: 118000,
    currency: "USD",
    image: chairImage,
    gallery: [chairImage, daybedImage],
    imageAlt: "Low sculptural oak lounge chair with a pale woven seat",
    dimensions: "W 70 × D 76 × H 69 cm",
    dimensionsSpec: { widthCm: 70, depthCm: 76, heightCm: 69 },
    leadTime: "4–6 weeks",
    stock: 9,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T10:00:00.000Z",
    translations: {
      en: {
        name: "Nagi Lounge Chair",
        subtitle: "Flax canvas · Oak",
        description:
          "A relaxed lounge chair balanced between a wide, grounded stance and a lightly suspended woven seat.",
        story:
          "The undyed flax canvas is tensioned over a shaped oak frame and can be removed for repair or replacement.",
        imageAlt: "Low sculptural solid-oak lounge chair with a pale woven flax seat",
        material: ["Solid oak", "Undyed flax canvas"],
        dimensions: "W 70 × D 76 × H 69 cm",
        leadTime: "Made to order · 4–6 weeks",
        care: "Brush the canvas lightly and spot-clean with cold water only.",
        seoTitle: "Nagi Oak and Flax Lounge Chair | ATLIER",
        seoDescription:
          "A low solid-oak lounge chair with a replaceable suspended seat in undyed woven flax canvas.",
      },
      ko: {
        name: "나기 라운지 체어",
        subtitle: "플랙스 캔버스 · 오크",
        description:
          "넓고 안정적인 스탠스와 가볍게 떠 있는 직조 좌판의 균형이 편안한 자세를 만드는 라운지 체어입니다.",
        story:
          "무염색 아마 캔버스를 형태감 있는 오크 프레임에 팽팽하게 걸었으며, 수리나 교체를 위해 분리할 수 있습니다.",
        imageAlt: "옅은 플랙스 직조 좌판을 갖춘 낮고 조형적인 솔리드 오크 라운지 체어",
        material: ["솔리드 오크", "무염색 플랙스 캔버스"],
        dimensions: "너비 70 × 깊이 76 × 높이 69 cm",
        leadTime: "주문 제작 · 4–6주",
        care: "캔버스는 가볍게 솔질하고 오염 부위만 찬물로 닦으세요.",
        seoTitle: "나기 오크 플랙스 라운지 체어 | ATLIER",
        seoDescription:
          "무염색 플랙스 캔버스 교체형 좌판을 갖춘 낮은 솔리드 오크 라운지 체어입니다.",
      },
      zh: {
        name: "凪休闲椅",
        subtitle: "亚麻帆布 · 橡木",
        description:
          "宽阔稳定的姿态与轻盈悬浮的编织座面保持平衡，带来松弛坐感。",
        story:
          "未染亚麻帆布绷覆于成型橡木框架上，可拆卸维修或更换。",
        imageAlt: "配浅色编织亚麻座面的低矮雕塑感实心橡木休闲椅",
        material: ["实心橡木", "未染亚麻帆布"],
        dimensions: "宽 70 × 深 76 × 高 69 cm",
        leadTime: "按单制作 · 4–6 周",
        care: "轻刷帆布，仅以冷水局部清洁。",
        seoTitle: "凪橡木亚麻休闲椅 | ATLIER",
        seoDescription:
          "配可更换未染编织亚麻悬浮座面的低矮实心橡木休闲椅。",
      },
    },
  },
  {
    id: "prd_aso_bench",
    slug: "aso-entry-bench",
    sku: "ATL-BEN-ASO-150-OAT",
    category: "seating",
    materialIds: ["solid-oak", "wool-boucle"],
    material: ["Solid oak", "Wool bouclé"],
    priceCents: 132000,
    currency: "USD",
    image: daybedImage,
    gallery: [daybedImage, chairImage],
    imageAlt: "Long oak bench with a pale oatmeal wool cushion",
    dimensions: "W 150 × D 48 × H 47 cm",
    dimensionsSpec: { widthCm: 150, depthCm: 48, heightCm: 47 },
    leadTime: "5–7 weeks",
    stock: 5,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T11:00:00.000Z",
    translations: {
      en: {
        name: "Aso Entry Bench",
        subtitle: "Wool bouclé · Oak",
        description:
          "A slender upholstered bench scaled for an entry, the foot of a bed or an open dining room.",
        story:
          "Aso pairs a softly rounded oak rail with a firm natural-wool cushion tailored in tactile oatmeal bouclé.",
        imageAlt: "Long solid-oak entry bench with a pale oatmeal wool-bouclé cushion",
        material: ["Solid oak", "Wool bouclé", "Natural wool"],
        dimensions: "W 150 × D 48 × H 47 cm",
        leadTime: "Made to order · 5–7 weeks",
        care: "Vacuum on low suction and blot spills immediately without rubbing.",
        seoTitle: "Aso Oak and Wool Entry Bench | ATLIER",
        seoDescription:
          "A slender solid-oak entry bench with a tailored oatmeal wool-bouclé cushion.",
      },
      ko: {
        name: "아소 엔트리 벤치",
        subtitle: "울 부클레 · 오크",
        description:
          "현관과 침대 끝, 열린 다이닝룸에 자연스럽게 어울리는 날렵한 업홀스터리 벤치입니다.",
        story:
          "부드럽게 둥근 오크 레일에 탄탄한 천연 울 쿠션을 더하고 촉감 좋은 오트밀 부클레로 마감했습니다.",
        imageAlt: "옅은 오트밀 울 부클레 쿠션을 올린 긴 솔리드 오크 엔트리 벤치",
        material: ["솔리드 오크", "울 부클레", "천연 울"],
        dimensions: "너비 150 × 깊이 48 × 높이 47 cm",
        leadTime: "주문 제작 · 5–7주",
        care: "약한 세기로 먼지를 흡입하고 오염은 문지르지 말고 즉시 눌러 닦으세요.",
        seoTitle: "아소 오크 울 엔트리 벤치 | ATLIER",
        seoDescription:
          "오트밀 울 부클레 쿠션을 정교하게 맞춘 날렵한 솔리드 오크 엔트리 벤치입니다.",
      },
      zh: {
        name: "阿苏玄关长凳",
        subtitle: "羊毛圈绒 · 橡木",
        description:
          "纤细软包长凳，比例适合玄关、床尾或开放式餐厅。",
        story:
          "柔和圆润的橡木边梁结合结实天然羊毛软垫，并以触感丰富的燕麦色圈绒面料包覆。",
        imageAlt: "配浅燕麦色羊毛圈绒坐垫的修长实心橡木玄关长凳",
        material: ["实心橡木", "羊毛圈绒", "天然羊毛"],
        dimensions: "宽 150 × 深 48 × 高 47 cm",
        leadTime: "按单制作 · 5–7 周",
        care: "低档吸尘，污渍请立即轻压吸除，避免摩擦。",
        seoTitle: "阿苏橡木羊毛玄关长凳 | ATLIER",
        seoDescription:
          "配精裁燕麦色羊毛圈绒软垫的纤细实心橡木玄关长凳。",
      },
    },
  },
  {
    id: "prd_mori_console",
    slug: "mori-media-console",
    sku: "ATL-STO-MORI-180-SMK",
    category: "storage",
    materialIds: ["smoked-oak", "linen-mesh"],
    material: ["Smoked oak", "Linen mesh"],
    priceCents: 248000,
    currency: "USD",
    image: sideboardImage,
    gallery: [sideboardImage, sofaImage],
    imageAlt: "Low smoked-oak media console with quiet flush doors",
    dimensions: "W 180 × D 46 × H 54 cm",
    dimensionsSpec: { widthCm: 180, depthCm: 46, heightCm: 54 },
    leadTime: "7–9 weeks",
    stock: 4,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T12:00:00.000Z",
    translations: {
      en: {
        name: "Mori Media Console",
        subtitle: "Smoked oak · Linen mesh",
        description:
          "A low media cabinet that conceals equipment while allowing remotes and ventilation to work through woven linen panels.",
        story:
          "Mori's sliding doors align to a continuous smoked-oak grain, with removable linen mesh held in slim timber frames.",
        imageAlt: "Low smoked-oak media console with flush woven-linen sliding doors",
        material: ["Smoked oak", "Woven linen", "Blackened steel"],
        dimensions: "W 180 × D 46 × H 54 cm",
        leadTime: "Made to order · 7–9 weeks",
        care: "Dust timber and linen mesh with a clean, dry microfiber cloth.",
        seoTitle: "Mori Smoked Oak Media Console | ATLIER",
        seoDescription:
          "A low smoked-oak media cabinet with ventilated woven-linen sliding doors and discreet cable routes.",
      },
      ko: {
        name: "모리 미디어 콘솔",
        subtitle: "스모크드 오크 · 리넨 메시",
        description:
          "직조 리넨 패널을 통해 리모컨 신호와 환기가 가능하면서 기기를 단정하게 숨기는 낮은 미디어 수납장입니다.",
        story:
          "연속된 스모크드 오크 결을 따라 슬라이딩 도어가 정렬되며, 가느다란 목재 프레임의 리넨 메시는 분리할 수 있습니다.",
        imageAlt: "직조 리넨 플러시 슬라이딩 도어를 갖춘 낮은 스모크드 오크 미디어 콘솔",
        material: ["스모크드 오크", "직조 리넨", "블랙 스틸"],
        dimensions: "너비 180 × 깊이 46 × 높이 54 cm",
        leadTime: "주문 제작 · 7–9주",
        care: "깨끗하고 마른 극세사 천으로 목재와 리넨 메시의 먼지를 닦으세요.",
        seoTitle: "모리 스모크드 오크 미디어 콘솔 | ATLIER",
        seoDescription:
          "통풍 가능한 직조 리넨 슬라이딩 도어와 정돈된 케이블 경로를 갖춘 낮은 스모크드 오크 미디어 수납장입니다.",
      },
      zh: {
        name: "森影音柜",
        subtitle: "烟熏橡木 · 亚麻网布",
        description:
          "低矮影音柜将设备藏于整洁立面后，编织亚麻面板仍可透过遥控信号并保持通风。",
        story:
          "滑门沿连续烟熏橡木纹理对齐，纤细木框内的亚麻网布可拆卸。",
        imageAlt: "配齐平编织亚麻滑门的低矮烟熏橡木影音柜",
        material: ["烟熏橡木", "编织亚麻", "发黑钢材"],
        dimensions: "宽 180 × 深 46 × 高 54 cm",
        leadTime: "按单制作 · 7–9 周",
        care: "使用洁净干燥的超细纤维布为木材和亚麻网布除尘。",
        seoTitle: "森烟熏橡木影音柜 | ATLIER",
        seoDescription:
          "配通风编织亚麻滑门与隐蔽走线设计的低矮烟熏橡木影音柜。",
      },
    },
  },
  {
    id: "prd_enso_pendant",
    slug: "enso-washi-pendant",
    sku: "ATL-LGT-ENSO-062-WHI",
    category: "lighting",
    materialIds: ["washi-paper", "dark-bronze"],
    material: ["Washi paper", "Dark bronze"],
    priceCents: 76000,
    currency: "USD",
    image: lampImage,
    gallery: [lampImage, diningImage],
    imageAlt: "Large folded washi pendant casting a warm diffuse glow",
    dimensions: "Ø 62 × H 38 cm",
    dimensionsSpec: { widthCm: 62, depthCm: 62, heightCm: 38 },
    leadTime: "3–4 weeks",
    stock: 14,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T13:00:00.000Z",
    translations: {
      en: {
        name: "Enso Washi Pendant",
        subtitle: "Hand-folded washi · Bronze",
        description:
          "A broad paper pendant that draws a calm pool of light over a dining table without closing the room in.",
        story:
          "Two layers of handmade washi soften a dimmable LED globe, while a fine bronze ring keeps the form precise.",
        imageAlt: "Large hand-folded washi pendant casting a warm diffuse glow",
        material: ["Washi paper", "Dark bronze"],
        dimensions: "Ø 62 × H 38 cm",
        leadTime: "In stock · Ships in 3–4 weeks",
        care: "Switch off before dusting gently with a clean featherweight brush.",
        seoTitle: "Enso Hand-Folded Washi Pendant | ATLIER",
        seoDescription:
          "A broad, two-layer hand-folded washi pendant with a fine dark-bronze frame and dimmable warm light.",
      },
      ko: {
        name: "엔소 와시 펜던트",
        subtitle: "수제 와시 · 브론즈",
        description:
          "공간을 답답하게 막지 않으면서 다이닝 테이블 위에 차분한 빛의 영역을 만드는 넓은 페이퍼 펜던트입니다.",
        story:
          "두 겹의 수제 와시가 밝기 조절형 LED의 빛을 부드럽게 만들고 가느다란 브론즈 링이 형태를 정교하게 잡아줍니다.",
        imageAlt: "따뜻하고 은은한 빛을 내는 대형 수작업 와시 펜던트",
        material: ["와시 페이퍼", "다크 브론즈"],
        dimensions: "지름 62 × 높이 38 cm",
        leadTime: "재고 보유 · 3–4주 내 발송",
        care: "전원을 끈 뒤 깨끗하고 매우 부드러운 솔로 가볍게 먼지를 털어주세요.",
        seoTitle: "엔소 수작업 와시 펜던트 | ATLIER",
        seoDescription:
          "가느다란 다크 브론즈 프레임과 밝기 조절형 온백색 조명을 갖춘 넓은 2겹 수작업 와시 펜던트입니다.",
      },
      zh: {
        name: "圆相和纸吊灯",
        subtitle: "手工和纸 · 青铜",
        description:
          "宽阔纸艺吊灯在餐桌上营造平静光域，同时保持空间开阔。",
        story:
          "双层手工和纸柔化可调光 LED 灯泡，纤细青铜环令形态保持精准。",
        imageAlt: "散发温暖漫射光的大型手工折叠和纸吊灯",
        material: ["和纸", "深色青铜"],
        dimensions: "直径 62 × 高 38 cm",
        leadTime: "现货 · 3–4 周内发货",
        care: "关闭电源后，以洁净轻柔的软刷小心除尘。",
        seoTitle: "圆相手工和纸吊灯 | ATLIER",
        seoDescription:
          "配纤细深色青铜框架与可调暖光的宽阔双层手工折叠和纸吊灯。",
      },
    },
  },
  {
    id: "prd_kura_modular_sofa",
    slug: "kura-modular-sofa",
    sku: "ATL-SOF-KURA-276-SND",
    category: "seating",
    materialIds: ["belgian-linen", "solid-oak", "natural-latex"],
    material: ["Belgian linen", "Solid oak", "Natural latex"],
    priceCents: 385000,
    currency: "USD",
    image: sofaImage,
    gallery: [sofaImage, daybedImage],
    imageAlt: "Deep sand-linen modular sofa with a low oak plinth",
    dimensions: "W 276 × D 104 × H 70 cm",
    dimensionsSpec: { widthCm: 276, depthCm: 104, heightCm: 70 },
    leadTime: "9–12 weeks",
    stock: 2,
    status: "published",
    featured: false,
    newArrival: true,
    updatedAt: "2026-06-07T14:00:00.000Z",
    translations: {
      en: {
        name: "Kura Modular Sofa",
        subtitle: "Belgian linen · Three modules",
        description:
          "Three deep modules sit on a single oak plinth, keeping the generous sofa visually calm and close to the ground.",
        story:
          "Each module can be reconfigured or replaced independently. Layered natural latex and feather wrap retain shape without feeling formal.",
        imageAlt: "Deep sand-colored Belgian-linen modular sofa on a low oak plinth",
        material: ["Belgian linen", "Solid oak", "Natural latex", "Feather wrap"],
        dimensions: "W 276 × D 104 × H 70 cm",
        leadTime: "Made to order · 9–12 weeks",
        care: "Rotate cushions monthly and dry-clean removable covers only.",
        seoTitle: "Kura Belgian Linen Modular Sofa | ATLIER",
        seoDescription:
          "A deep three-module Belgian-linen sofa on a continuous solid-oak plinth with natural-latex cushioning.",
      },
      ko: {
        name: "쿠라 모듈러 소파",
        subtitle: "벨기에 리넨 · 3개 모듈",
        description:
          "깊이감 있는 세 개의 모듈을 하나의 오크 플린스 위에 올려 넉넉한 크기에도 낮고 차분한 인상을 주는 소파입니다.",
        story:
          "각 모듈은 독립적으로 재구성하거나 교체할 수 있습니다. 천연 라텍스 레이어와 페더 랩이 격식 없이 편안하면서도 형태를 유지합니다.",
        imageAlt: "낮은 오크 플린스 위에 놓인 깊은 샌드 컬러 벨기에 리넨 모듈러 소파",
        material: ["벨기에 리넨", "솔리드 오크", "천연 라텍스", "페더 랩"],
        dimensions: "너비 276 × 깊이 104 × 높이 70 cm",
        leadTime: "주문 제작 · 9–12주",
        care: "매달 쿠션 방향을 바꾸고 분리형 커버는 드라이클리닝하세요.",
        seoTitle: "쿠라 벨기에 리넨 모듈러 소파 | ATLIER",
        seoDescription:
          "연속된 솔리드 오크 플린스와 천연 라텍스 쿠션을 갖춘 깊은 3모듈 벨기에 리넨 소파입니다.",
      },
      zh: {
        name: "仓模块沙发",
        subtitle: "比利时亚麻 · 三模块",
        description:
          "三个深座模块置于同一橡木底座上，让宽大的沙发保持贴近地面且视觉安静。",
        story:
          "每个模块均可独立重组或更换。分层天然乳胶与羽毛包覆既能保持形态，又不过分正式。",
        imageAlt: "置于低矮橡木底座上的深座沙色比利时亚麻模块沙发",
        material: ["比利时亚麻", "实心橡木", "天然乳胶", "羽毛包覆"],
        dimensions: "宽 276 × 深 104 × 高 70 cm",
        leadTime: "按单制作 · 9–12 周",
        care: "每月翻转坐垫，可拆卸布套仅限干洗。",
        seoTitle: "仓比利时亚麻模块沙发 | ATLIER",
        seoDescription:
          "置于连续实心橡木底座上、采用天然乳胶坐垫的深座三模块比利时亚麻沙发。",
      },
    },
  },
];

export const catalog = catalogProducts;
