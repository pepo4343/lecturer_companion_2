# AI + IoT + Smart Agriculture — image manifest

ภาพทั้งหมดในโฟลเดอร์นี้เป็นภาพถ่ายหรือภาพข้อมูลจริงจากแหล่งออนไลน์ ไม่ใช่ภาพที่สร้างด้วย AI ไฟล์ที่ดาวน์โหลดเป็นสำเนาขนาดเหมาะกับงานนำเสนอ โดยเก็บหน้าแหล่งที่มา ผู้สร้าง และสัญญาอนุญาตไว้ด้านล่าง การแสดงผลควรรักษาเครดิตตามตาราง และไม่สื่อว่าเจ้าของภาพรับรองเนื้อหาในสไลด์

## Recommended slide mapping

| Slide | หัวข้อ | Asset ที่แนะนำ | เหตุผล/ข้อควรระวัง |
|---:|---|---|---|
| 1 | เมื่อฟาร์มรับรู้ คิด และลงมือทำ | `01-thailand-rice-paddy.jpg` | เปิดเรื่องด้วยบริบทเกษตรไทยที่ชัดและมีพื้นที่วางหัวเรื่อง |
| 2 | ถ้าต้นไม้ส่งข้อความหาเราได้… | `02-thai-rice-farmer.jpg` | ใช้ภาพคนจริงเพื่อเชื่อม “ข้อความจากพืช” กับการตัดสินใจของเกษตรกร |
| 3 | IoT, AI, ทั้งคู่ หรือ Automation? | ไม่ใช้ภาพ; ใช้ native 4-corner activity | โครงแบ่งประเภทอ่านง่ายและแม่นกว่าภาพสต็อก |
| 4 | วงจรที่ทำให้ฟาร์ม “ฉลาด” | ไม่ใช้ภาพ; ใช้ native loop | ควรเห็น Sense → Connect → Decide → Act → Learn เป็นวงจรเดียว |
| 5 | Sense: เปลี่ยนโลกจริงให้เป็นข้อมูล | `06-soil-sensor-field-usda.jpg`, `07-soil-moisture-sensor.jpg` | ภาพบริบทการติดตั้งจริง + ภาพใกล้ของหัววัด |
| 6 | Connect: ส่งอย่างไรให้ถึง แม้เน็ตล่ม | `08-farm-weather-station.jpg` | เห็นสถานีตรวจวัดและจุดสื่อสารกลางแจ้งจริง |
| 7 | Decide: ใช้ Rule หรือใช้ AI? | ไม่ใช้ภาพ; ใช้ native comparison | ตาราง/เส้นแบ่ง Rule กับ AI ช่วยให้เห็นเกณฑ์ตัดสินใจตรงกว่า |
| 8 | Act: เมื่อข้อมูลกลับไปเปลี่ยนโลกจริง | `10-irrigation-valve-usda.jpg` | แสดง actuator ที่เปลี่ยนข้อมูลเป็นการเปิด–ปิดน้ำจริง |
| 9 | Learn: วัดผล แล้วจึงปรับปรุง | `15-landsat-center-pivot-crops.jpg` | ภาพดาวเทียมช่วยสื่อการวัดผลเชิงพื้นที่และติดตามการเปลี่ยนแปลง |
| 10 | HandySense: Smart Farm แบบไทย | `11-wireless-irrigation-station-usda.jpg` | ใช้เป็น “ภาพประกอบระบบตรวจวัด/ให้น้ำอัจฉริยะทั่วไป” เท่านั้น ไม่ใช่ภาพ HandySense; ให้ native schematic เป็นภาพหลัก |
| 11 | วันนี้คุณคือ Controller | `03-thai-rice-farmers.jpg` | ผูกกิจกรรมควบคุมกับสถานการณ์นาข้าวและคนทำงานจริง |
| 12 | ฟาร์ม “ฉลาด” ก็พังได้ | ไม่ใช้ภาพ; ใช้ native fault path | sensor/network/model/actuator เป็นความล้มเหลวคนละชนิด ภาพเดียวอาจทำให้เข้าใจผิด |
| 13 | AI มองโรคพืชอย่างไร? | `14-diseased-plumeria-leaves.jpg` | ใบสองระดับอาการเหมาะกับการอธิบาย input/feature/classification; ห้ามระบุโรคเพราะต้นฉบับระบุว่าไม่ทราบสาเหตุ |
| 14 | 99.35% ในฉากเดิม → 31.4% ในโลกใหม่ | ไม่ใช้ภาพ; ใช้ native chart | ตัวเลขและ domain shift ควรเป็นกราฟตรง ๆ ไม่ใช้ภาพที่อาจทำให้ดูเหมือนผลทดลองเฉพาะชุดข้อมูล |
| 15 | ปัญหาต่างกัน แต่วงจรเหมือนเดิม | `12-mushroom-farm.jpg`, `13-insect-trap.jpg`, `19-agriculture-drone.jpg` | สามบริบทจริงสำหรับเปรียบเทียบวงจรเดียวกันโดยไม่ใช้ภาพซ้ำ |
| 16 | Edge หรือ Cloud? คำตอบมักคือ “ทั้งคู่” | `09-raspberry-pi-edge.jpg`, `16-cloud-server-racks.jpg` | เปรียบเทียบอุปกรณ์หน้างานกับศูนย์ข้อมูลแบบเห็นภาพทันที |
| 17 | ระบบรับผิดชอบ: 3 โล่ + 1 เบรก | `17-emergency-stop.jpg` | ทำให้แนวคิด human override/fail-safe จับต้องได้; ใช้ native shields ประกอบ |
| 18 | Smart ไม่ได้แปลว่ามี Gadget เยอะ | `04-thailand-isan-rice-field.jpg` | ย้ำว่าคะแนนต้องวัดจากผลลัพธ์ในฟาร์มจริง ไม่ใช่จำนวนอุปกรณ์ |
| 19 | ออกแบบฟาร์มที่ “ฉลาดพอดี” | `18-students-robot-prototype.jpg` | สื่อการทำต้นแบบและทำงานเป็นทีมของผู้เรียน |
| 20 | Pitch + Exit Ticket | `05-thai-students-rice-experiment.png` | ปิดด้วยภาพนักเรียนไทยกำลังทดลองและอภิปรายร่วมกัน |

## Asset registry and required credits

### 01 — Thailand rice paddy

- File: `01-thailand-rice-paddy.jpg` — 1920 × 1499 px
- Source page: [Rice paddy in Thailand (Boon Kho Ku Sui Bridge)](https://commons.wikimedia.org/wiki/File:Rice_paddy_in_Thailand_(Boon_Kho_Ku_Sui_Bridge).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Rice_paddy_in_Thailand_%28Boon_Kho_Ku_Sui_Bridge%29.jpg/1920px-Rice_paddy_in_Thailand_%28Boon_Kho_Ku_Sui_Bridge%29.jpg)
- Credit/license: Eerin25 — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- Thai alt: `ทุ่งนาสีเขียวและสะพานไม้ไผ่ที่ปาย ประเทศไทย`

### 02 — Thai rice farmer

- File: `02-thai-rice-farmer.jpg` — 1920 × 2880 px
- Source page: [MaeChan Thailand Rice-Farmer-01](https://commons.wikimedia.org/wiki/File:MaeChan_Thailand_Rice-Farmer-01.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/MaeChan_Thailand_Rice-Farmer-01.jpg/1920px-MaeChan_Thailand_Rice-Farmer-01.jpg)
- Credit/license: CEphoto, Uwe Aranas — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Thai alt: `ชาวนาเกี่ยวข้าวด้วยเคียวที่แม่จัน จังหวัดเชียงราย`

### 03 — Thai rice farmers

- File: `03-thai-rice-farmers.jpg` — 960 × 576 px
- Source page: [Rice Farmers in Thailand](https://commons.wikimedia.org/wiki/File:Rice_Farmers_in_Thailand.jpg)
- Download: [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/1/19/Rice_Farmers_in_Thailand.jpg)
- Credit/license: Jtorquy — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- Thai alt: `ชาวนาไทยหลายคนกำลังทำงานร่วมกันในนาข้าว`

### 04 — Isan rice field

- File: `04-thailand-isan-rice-field.jpg` — 1024 × 768 px
- Source page: [Farm TH](https://commons.wikimedia.org/wiki/File:Farm_TH.jpg)
- Download: [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/4/49/Farm_TH.jpg)
- Credit/license: Love Krittaya — public domain dedication; see the source page
- Thai alt: `ทุ่งนาในภาคอีสานของประเทศไทย`

### 05 — Thai students doing a rice experiment

- File: `05-thai-students-rice-experiment.png` — 1920 × 1280 px
- Source page: [Youth Scientist 06](https://commons.wikimedia.org/wiki/File:Youth_Scientist_06.png)
- Download: [1920 px PNG](https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Youth_Scientist_06.png/1920px-Youth_Scientist_06.png)
- Credit/license: Thanakorn Suwantrai — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Thai alt: `นักเรียนไทยชั้น ม.1 ทดลองใช้ไอโอดีนแยกข้าวเหนียวกับข้าวเจ้า`

### 06 — Soil sensor in the field

- File: `06-soil-sensor-field-usda.jpg` — 1920 × 1280 px
- Source page: [20211105-FPAC-PJK-4640 TONED](https://commons.wikimedia.org/wiki/File:20211105-FPAC-PJK-4640_TONED.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/20211105-FPAC-PJK-4640_TONED.jpg/1920px-20211105-FPAC-PJK-4640_TONED.jpg)
- Credit/license: USDAgov; photo by Preston Keres — public domain, U.S. federal government work
- Thai alt: `เกษตรกรและนักอนุรักษ์ตรวจเซนเซอร์ความชื้นดินที่ติดตั้งในแปลง`

### 07 — Soil moisture sensor close-up

- File: `07-soil-moisture-sensor.jpg` — 1920 × 2820 px
- Source page: [Soil moisture sensor](https://commons.wikimedia.org/wiki/File:Soil_moisture_sensor.JPG)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/Soil_moisture_sensor.JPG/1920px-Soil_moisture_sensor.JPG)
- Credit/license: Sealman — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- Thai alt: `หัววัดความชื้นดินแบบง่ายวางข้างต้นไม้`

### 08 — Farm weather station

- File: `08-farm-weather-station.jpg` — 1920 × 1268 px
- Source page: [Farm Weather Monitoring Station — Davis Instruments](https://commons.wikimedia.org/wiki/File:Farm_Weather_Monitoring_Station_-_Davis_Instruments_(46833704315).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Farm_Weather_Monitoring_Station_-_Davis_Instruments_%2846833704315%29.jpg/1920px-Farm_Weather_Monitoring_Station_-_Davis_Instruments_%2846833704315%29.jpg)
- Credit/license: Tony Webster — [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- Thai alt: `สถานีตรวจอากาศและเครื่องบันทึกข้อมูลตั้งอยู่กลางพื้นที่เกษตร`

### 09 — Raspberry Pi edge computer

- File: `09-raspberry-pi-edge.jpg` — 1920 × 1280 px
- Source page: [RaspberryPi](https://commons.wikimedia.org/wiki/File:RaspberryPi.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/RaspberryPi.jpg/1920px-RaspberryPi.jpg)
- Credit/license: Jwrodgers — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Thai alt: `บอร์ดคอมพิวเตอร์ Raspberry Pi สำหรับประมวลผลใกล้หน้างาน`

### 10 — Irrigation valve

- File: `10-irrigation-valve-usda.jpg` — 1920 × 1278 px
- Source page: [Irrigation valve set for drip irrigation system](https://commons.wikimedia.org/wiki/File:Irrigation_valve_set_for_drip_irrigation_system_being_installed_on_Blake_Davis_Farms_in_Lamb_County_near_Littlefield,_Texas_(24818847790).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Irrigation_valve_set_for_drip_irrigation_system_being_installed_on_Blake_Davis_Farms_in_Lamb_County_near_Littlefield%2C_Texas_%2824818847790%29.jpg/1920px-Irrigation_valve_set_for_drip_irrigation_system_being_installed_on_Blake_Davis_Farms_in_Lamb_County_near_Littlefield%2C_Texas_%2824818847790%29.jpg)
- Credit/license: USDA NRCS Texas — public domain, U.S. federal government work
- Thai alt: `ชุดวาล์วของระบบน้ำหยดระหว่างติดตั้งในฟาร์ม`

### 11 — Wireless irrigation monitoring station

- File: `11-wireless-irrigation-station-usda.jpg` — 1920 × 2885 px
- Source page: [Drought Mitigation — Wireless Irrigation Monitoring Network](https://commons.wikimedia.org/wiki/File:Drought_Mitigation_-_Reiter_Berry_Farms_-_Wireless_Irrigation_monitoring_Network_(20150827-NRCS-LSC-0202).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/e/e8/Drought_Mitigation_-_Reiter_Berry_Farms_-_Wireless_Irrigation_monitoring_Network_%2820150827-NRCS-LSC-0202%29.jpg/1920px-Drought_Mitigation_-_Reiter_Berry_Farms_-_Wireless_Irrigation_monitoring_Network_%2820150827-NRCS-LSC-0202%29.jpg)
- Credit/license: USDAgov; photo by Lance Cheung — public domain, U.S. federal government work
- Thai alt: `สถานีตรวจอากาศพลังงานแสงอาทิตย์ในเครือข่ายติดตามการให้น้ำ`

### 12 — Mushroom farm

- File: `12-mushroom-farm.jpg` — 1920 × 3415 px
- Source page: [Mushroom farm](https://commons.wikimedia.org/wiki/File:Mushroom_farm.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Mushroom_farm.jpg/1920px-Mushroom_farm.jpg)
- Credit/license: ProjectManhattan — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Thai alt: `ชั้นเพาะเห็ดเรียงเป็นแถวภายในโรงเพาะ`

### 13 — Insect trap

- File: `13-insect-trap.jpg` — 1920 × 1280 px
- Source page: [Insect Trap](https://commons.wikimedia.org/wiki/File:Insect_Trap.jpg)
- Download: [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/4/4f/Insect_Trap.jpg)
- Credit/license: MarkBuckawicki — [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
- Thai alt: `กับดักแมลงติดตั้งอยู่ในแปลงข้าวโพด`

### 14 — Diseased leaves

- File: `14-diseased-plumeria-leaves.jpg` — 1920 × 2485 px
- Source page: [Unknown Plumeria Leaf Disease Scan](https://commons.wikimedia.org/wiki/File:Unknown_Plumeria_Leaf_Disease_Scan.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/6/61/Unknown_Plumeria_Leaf_Disease_Scan.jpg/1920px-Unknown_Plumeria_Leaf_Disease_Scan.jpg)
- Credit/license: Drewmutt — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- Thai alt: `ใบลีลาวดีสองใบที่มีอาการผิดปกติต่างระดับบนพื้นหลังเรียบ`

### 15 — Landsat crop image

- File: `15-landsat-center-pivot-crops.jpg` — 1280 × 720 px
- Source page: [Landsat sees crops in Kansas](https://commons.wikimedia.org/wiki/File:Landsat_sees_crops_in_Kansas.jpg)
- Download: [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/d/d9/Landsat_sees_crops_in_Kansas.jpg)
- Credit/license: NASA — public domain, U.S. federal government work
- Thai alt: `ภาพดาวเทียม Landsat แสดงแปลงเกษตรชลประทานแบบวงกลมในรัฐแคนซัส`

### 16 — Cloud server racks

- File: `16-cloud-server-racks.jpg` — 1920 × 1280 px
- Source page: [Experience our server racks](https://commons.wikimedia.org/wiki/File:Experience_our_server_racks_(8531003630).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Experience_our_server_racks_%288531003630%29.jpg/1920px-Experience_our_server_racks_%288531003630%29.jpg)
- Credit/license: Dell Inc. — [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- Thai alt: `ตู้เซิร์ฟเวอร์หลายตู้ในศูนย์ข้อมูลสำหรับการประมวลผลบนคลาวด์`

### 17 — Emergency stop

- File: `17-emergency-stop.jpg` — 1351 × 852 px
- Source page: [Emergency stop button](https://commons.wikimedia.org/wiki/File:Emergency_stop_button.jpg)
- Download: [Original JPEG](https://upload.wikimedia.org/wikipedia/commons/d/df/Emergency_stop_button.jpg)
- Credit/license: Cjp24 — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- Thai alt: `ปุ่มหยุดฉุกเฉินสีแดงบนพื้นสีเหลืองของแผงควบคุม`

### 18 — Students building a robot prototype

- File: `18-students-robot-prototype.jpg` — 1920 × 1440 px
- Source page: [School students check their self-made robotic cat](https://commons.wikimedia.org/wiki/File:School_students_check_their_self-made_robotic_cat.jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/School_students_check_their_self-made_robotic_cat.jpg/1920px-School_students_check_their_self-made_robotic_cat.jpg)
- Credit/license: Maksim Popov — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Thai alt: `นักเรียนช่วยกันตรวจสอบหุ่นยนต์ต้นแบบที่สร้างขึ้นเองบนโต๊ะ`

### 19 — Agriculture drone

- File: `19-agriculture-drone.jpg` — 1920 × 1280 px
- Source page: [Drone in Soybean Field](https://commons.wikimedia.org/wiki/File:Drone_in_Soybean_Field_(48750573146).jpg)
- Download: [1920 px JPEG](https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Drone_in_Soybean_Field_%2848750573146%29.jpg/1920px-Drone_in_Soybean_Field_%2848750573146%29.jpg)
- Credit/license: United Soybean Board / Soybean Checkoff — [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- Thai alt: `โดรนบินต่ำเหนือแปลงถั่วเหลืองเพื่อสำรวจพื้นที่เกษตร`

## HandySense image note

ไม่ได้คัดลอกภาพจากเว็บไซต์ NSTDA/NECTEC เพราะ [ข้อกำหนดการใช้งานของ NSTDA](https://www.nstda.or.th/home/terms-of-service/) ระบุว่าเนื้อหาและภาพมีลิขสิทธิ์และการนำไปใช้ต้องได้รับอนุญาต เว้นแต่หน้าหรือไฟล์นั้นจะระบุสิทธิ์อื่นอย่างชัดเจน ดังนั้นสไลด์ HandySense ควรใช้แผนผังที่สร้างในเว็บเป็นภาพหลัก และใช้ `11-wireless-irrigation-station-usda.jpg` เป็นภาพประกอบระบบ smart irrigation ทั่วไปพร้อมคำกำกับว่าไม่ใช่ HandySense

## Validation

- ตรวจ decode ไฟล์ครบ 19 ไฟล์: JPEG 18 ไฟล์และ PNG 1 ไฟล์
- ความละเอียดต่ำสุดคือ 960 × 576 px; ทุกไฟล์เปิดได้และไม่มีไฟล์ HTML/ข้อความปลอมเป็นภาพ
- ตรวจ contact sheet แล้วว่าภาพไม่แตก ไม่กลับด้าน และเนื้อหาตรงกับคำอธิบาย
- ก่อนใช้งานจริงให้ทดสอบ crop ที่อัตราส่วนของ canvas; อย่าตัดบุคคล อุปกรณ์ หรือป้ายเครดิตสำคัญออก
