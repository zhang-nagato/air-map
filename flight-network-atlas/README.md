# 个人飞行网络图 · Flight Network Atlas

基于 **Google Maps 默认图层（Roadmap）** 与 React + TypeScript + Vite 构建的个人航空飞行网络可视化应用，支持展示个人飞行航线、航空公司徽标、航班详细时间与准点统计、飞过机场的跑道/时区详细数据，以及交互式航站楼平面图与历史登机口定位。

## 🌐 在线预览

- **Cloud Run 在线部署**：https://flight-network-atlas-917234416933.europe-west2.run.app

## ✨ 核心功能

- **Google Maps 默认图层大圆航线网络**：基于 `@vis.gl/react-google-maps` 在默认图层绘制全部 53 个航段（区分已执飞实线与待起飞虚线），支持按频次/航司品牌色切换、年份/航司/关键词筛选，以及区域一键视角切换。
- **航班详细数据与航司 Logo**：内置 16 家航空公司高清 Logo（`public/logos/`）、中英文名、航空联盟、航班号、计划/实际起降时间、跨时区飞行时长、延误状态、机型、座位号与 PNR。
- **机场详细数据与跑道信息**：涵盖 32 座机场的 IATA/ICAO 代码、当地时间与时区、海拔坐标、85 条跑道尺寸与道面材质、个人起降次数及连通航线。
- **航站楼平面图与登机口足迹**：
  - 一键将 Google Maps 默认图层平滑缩放至航站楼近景（Zoom 17.5–18.5）浏览官方室内平面图，并标注个人历史登机/到达口；
  - 右侧内置可缩放拖拽的实测航站楼建筑平面轮廓图（SVG），高亮个人历史使用过的登机口。

## 🚀 本地运行

```bash
# 1. 安装依赖（支持 bun 或 npm）
bun install
# 或 npm install

# 2. 配置环境变量
cp .env.example .env
# 在 .env 中填入受限的 VITE_GOOGLE_MAPS_API_KEY

# 3. 启动本地开发服务
bun run dev

# 4. 生产构建与启动 Node.js 服务
bun run build
npm start
```

## 📁 目录结构

```text
flight-network-atlas/
├── index.html                  # 应用入口 HTML
├── package.json                # 依赖与脚本配置
├── server.js                   # Express 静态托管服务（监听 $PORT）
├── vite.config.ts              # Vite 构建配置
├── public/logos/               # 16 家航空公司高清 PNG Logo
└── src/
    ├── App.tsx                 # 主应用状态与视角调度
    ├── index.css               # 界面样式设计系统
    ├── components/
    │   ├── FlightMapCanvas.tsx # Google Maps 默认图层与大圆航线渲染
    │   ├── SidebarExplorer.tsx # 左侧统计 KPI、筛选与多维列表导航
    │   ├── DetailInspector.tsx # 右侧航线详情与机场档案抽屉
    │   ├── FlightCard.tsx      # 登机牌风格航班卡片
    │   └── TerminalBlueprint.tsx # 实测航站楼平面轮廓图与登机口定位
    └── data/
        ├── flights.csv         # Flighty 飞行记录原始数据
        ├── flightData.ts       # CSV 解析与航线/机场/航司统计聚合
        ├── airlines.ts         # 航空公司元数据与 Logo 映射
        ├── airportMeta.ts      # 机场中文名称、时区与航站楼结构摘要
        ├── ourairports.json    # 32 座机场及 85 条跑道权威数据
        └── terminals.json      # 32 座机场航站楼建筑轮廓与登机口坐标
```
