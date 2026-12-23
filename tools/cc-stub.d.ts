/**
 * 本地 tsc 校验专用 'cc' 模块声明(tools/tsconfig.check.json paths 指向本文件)。
 * 编辑器/构建时用真引擎; 本文件只为 `npx tsc -p tools/tsconfig.check.json`
 * 抓拼写/成员错, 成员签名与 Cocos Creator 3.8 实际 API 对齐, 缺的按需补。
 * 微信小游戏全局 wx 也在此声明。
 */

declare global {
    var wx: any;
}

export class Vec3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    clone(): Vec3;
}

export class Vec2 {
    constructor(x?: number, y?: number);
    x: number;
    y: number;
}

export class Quat {
    x: number;
    y: number;
    z: number;
    w: number;
}

export class Color {
    constructor(r?: number, g?: number, b?: number, a?: number);
    r: number;
    g: number;
    b: number;
    a: number;
    static WHITE: Color;
}

export class Node {
    constructor(name?: string);
    name: string;
    layer: number;
    active: boolean;
    isValid: boolean;
    angle: number;
    readonly children: Node[];
    readonly position: Vec3;
    scale: Vec3;
    static EventType: {
        TOUCH_START: string;
        TOUCH_MOVE: string;
        TOUCH_END: string;
        TOUCH_CANCEL: string;
    };
    addChild(child: Node): Node;
    removeAllChildren(): void;
    setPosition(x: number, y: number, z?: number): void;
    setScale(x: number, y: number, z?: number): void;
    on(type: string, cb: (...args: any[]) => void, target?: any): void;
    off(type: string, cb?: (...args: any[]) => void, target?: any): void;
    setSiblingIndex(index: number): void;
    getSiblingIndex(): number;
    getChildByName(name: string): Node | null;
    addComponent<T>(type: new (...args: any[]) => T): T;
    addComponent(type: any): any;
    getComponent<T>(type: new (...args: any[]) => T): T | null;
    getComponent(type: any): any;
    destroy(): void;
    emit(type: string, arg?: any): void;
}

export class Component {
    node: Node;
    enabled: boolean;
    isValid: boolean;
}

export class UITransform {
    width: number;
    height: number;
    setContentSize(w: number, h: number): void;
    setContentSize(size: { width: number; height: number }): void;
    /** 世界点(UI 视图系)→节点本地系(祖先旋转/缩放由 worldMatrix 链吸收) */
    convertToNodeSpaceAR(worldPoint: Vec3, out?: Vec3): Vec3;
    anchorX: number;
    anchorY: number;
}

export class Widget {}

export class Label extends Component {
    string: string;
    fontSize: number;
    lineHeight: number;
    color: Color;
    horizontalAlign: HorizontalTextAlignment;
    verticalAlign: VerticalTextAlignment;
    isBold: boolean;
    overflow: any;
    static Overflow: any;
    // 注意: 3.x 的 Label 没有静态 Align（那是 2.x 老写法, 运行时 undefined）,
    // 对齐用独立枚举 HorizontalTextAlignment/VerticalTextAlignment（2026-11-16 踩过）
}

export declare enum HorizontalTextAlignment {
    LEFT = 0,
    CENTER = 1,
    RIGHT = 2,
}

export declare enum VerticalTextAlignment {
    TOP = 0,
    CENTER = 1,
    BOTTOM = 2,
}

export class Graphics {
    fillColor: Color;
    strokeColor: Color;
    lineWidth: number;
    clear(): void;
    rect(x: number, y: number, w: number, h: number): void;
    roundRect(x: number, y: number, w: number, h: number, r: number): void;
    circle(x: number, y: number, r: number): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    close(): void;
    arc(x: number, y: number, r: number, startAngle?: number, endAngle?: number, counterclockwise?: boolean): void;
    fill(): void;
    stroke(): void;
}

export class UIOpacity {
    opacity: number;
}

export class Sprite extends Component {
    sizeMode: any;
    type: any;
    color: Color;
    spriteFrame: SpriteFrame | null;
    static SizeMode: { CUSTOM: any; TRIMMED: any; RAW: any };
    static Type: { SIMPLE: any; SLICED: any; TILED: any; FILLED: any };
}

/** v168 切水果: 模板遮罩(GRAPHICS_STENCIL 下本节点 Graphics 画多边形裁子节点) */
export class Mask extends Component {
    type: any;
    static Type: {
        RECT: any;
        ELLIPSE: any;
        GRAPHICS_STENCIL: any;
        IMAGE_STENCIL: any;
    };
}

/** 动态建纹理: new ImageAsset(原生 img)→Texture2D.image→SpriteFrame.texture */
export class ImageAsset {
    constructor(src?: any);
}

export class Rect {
    constructor(x?: number, y?: number, width?: number, height?: number);
    x: number;
    y: number;
    width: number;
    height: number;
}

export class SpriteFrame {
    texture: any;
    border: Rect;
}

export class Texture2D {
    image: any;
}

export class AudioClip {
    isValid: boolean;
    getDuration(): number;
    play(): void;
    /** 独立声道播一次(同 clip 可叠播; 翻卡两卡同词共享实例靠它不互吞) */
    playOneShot(volume?: number): void;
}

/** resources.load JSON 资源返回类型, .json 为解析后对象 */
export class JsonAsset {
    json: any;
}

export class BlockInputEvents {}

export class Canvas {
    cameraComponent: any;
    // 3.8.8 没有 alignWithScreen()——曾误声明此方法导致 tsc 放行、
    // 运行时 TypeError 掐断 Boot.onLoad（2026-11-16）
}

export class Camera {
    projection: any;
    clearFlags: any;
    clearColor: Color;
    visibility: number;
    priority: number;
    orthoHeight: number;
    static ProjectionType: { ORTHO: any; PERSPECTIVE: any };
    static ClearFlag: { SOLID_COLOR: any; SKYBOX: any };
}

export const Layers: { Enum: { DEFAULT: number; UI_2D: number } };

export const view: {
    setDesignResolutionSize(w: number, h: number, policy: any): void;
    getVisibleSize(): { width: number; height: number };
};

export const director: {
    getScene(): Node | null;
};

export const ResolutionPolicy: {
    FIXED_HEIGHT: number;
    FIXED_WIDTH: number;
};

export const _decorator: {
    ccclass(name?: string): <T>(t: T) => T;
};

export const assetManager: {
    loadRemote(url: string, cb: (err: Error | null, asset: any) => void): void;
    /** 加载分包 bundle(cards 等), 到手后 bundle.load('路径/资源', Type, cb) */
    loadBundle(name: string, cb: (err: Error | null, bundle: any) => void): void;
};

/** assets/resources 内置资源包(打包进小游戏, 不走域名白名单) */
export const resources: {
    load(path: string, type: any, cb: (err: Error | null, asset: any) => void): void;
};

export function tween(target?: any): TweenStub;

/** opts 镜像真引擎 ITweenOption(常用子集): easing 字符串如 backOut/sineInOut/quadOut */
export interface TweenOpt {
    easing?: string;
    onUpdate?: () => void;
}

export class TweenStub {
    to(duration: number, props: any, opts?: TweenOpt): TweenStub;
    by(duration: number, props: any, opts?: TweenOpt): TweenStub;
    delay(duration: number): TweenStub;
    call(cb: () => void): TweenStub;
    union(): TweenStub;
    repeatForever(): TweenStub;
    start(): TweenStub;
}
