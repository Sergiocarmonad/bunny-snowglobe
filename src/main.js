
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ==========================================
// 1. ESCENA
// ==========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x100e18);

// ==========================================
// 2. CÁMARA
// ==========================================

const camera = new THREE.PerspectiveCamera(
    40,
    window.innerWidth / window.innerHeight,
    0.01,
    1000
);

camera.position.set(0, 1, 8);

// ==========================================
// 3. RENDERER
// ==========================================

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

document.body.appendChild(renderer.domElement);

// ==========================================
// 4. ILUMINACIÓN GENERAL
// ==========================================

const ambientLight = new THREE.AmbientLight(0x71809f, 0.04);
scene.add(ambientLight);

const hemisphereLight = new THREE.HemisphereLight(
    0x9caed0,
    0x17101a,
    0.04
);
scene.add(hemisphereLight);

const frontLight = new THREE.DirectionalLight(0xffd5a1, 0.9);
frontLight.position.set(2, 3, 8);
scene.add(frontLight);

// ==========================================
// 5. VARIABLES DE NIEVE
// ==========================================

let snow = null;
let snowCount = 450;
let snowRadius = 0;

let snowCenter = new THREE.Vector3();

let snowSpeeds = new Float32Array(snowCount);
let snowDrifts = new Float32Array(snowCount);

// ==========================================
// 6. CARGAR MODELO
// ==========================================

const loader = new GLTFLoader();

loader.load(
    '/models/snowglobe.glb',

    (gltf) => {

        const snowglobe = gltf.scene;

        // Orientar el frente
        snowglobe.rotation.y = Math.PI;

        scene.add(snowglobe);

        // ======================================
        // 6.1 MAPA DE ROUGHNESS DEL CONEJO
        // ======================================

        const textureLoader = new THREE.TextureLoader();

        const roughnessTexture = textureLoader.load(
            '/textures/bunny_roughness.png'
        );

        roughnessTexture.colorSpace = THREE.NoColorSpace;

        // Identificar todos los materiales
        snowglobe.traverse((object) => {

            if (!object.isMesh) return;

            const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];

            materials.forEach((material) => {

                console.log(
                    'Objeto:',
                    object.name,
                    '| Material:',
                    material.name
                );

            });

        });

        // ======================================
        // 6.2 ASIGNAR ROUGHNESS
        // ======================================

        // IMPORTANTE:
        // Sustituir este nombre por el nombre real
        // del material del conejo cuando lo identifiquemos.

        // ======================================
// 6.2 ASIGNAR ROUGHNESS AL CONEJO
// ======================================

snowglobe.traverse((object) => {

    if (object.name === 'Bunny') {

        console.log('Conejo encontrado:', object.name);

        const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];

        materials.forEach((material) => {

            material.roughnessMap = roughnessTexture;
material.roughness = 1;
material.metalness = 0;
material.envMapIntensity = 0;
material.needsUpdate = true;

            console.log('Roughness aplicado a:', material.name);

        });

    }

});

        // Calcular dimensiones originales
        const box = new THREE.Box3().setFromObject(snowglobe);

        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        const maxDimension = Math.max(size.x, size.y, size.z);

        // Centrar modelo
        snowglobe.position.sub(center);

        snowglobe.updateMatrixWorld(true);

        // ======================================
        // 7. MATERIAL DEL VIDRIO
        // ======================================

        let glassObject = null;

        snowglobe.traverse((object) => {

            if (!object.isMesh) return;

            const materials = Array.isArray(object.material)
                ? object.material
                : [object.material];

            materials.forEach((material) => {

                if (material.name === 'Material.002') {

                    console.log('Vidrio encontrado:', material.name);

                    glassObject = object;

                    if (material.isMeshPhysicalMaterial) {

                        material.transmission = 0.55;
                        material.roughness = 0.12;
                        material.thickness = 0.2;
                        material.ior = 1.45;

                    } else {

                        material.transparent = true;
                        material.opacity = 0.30;
                        material.roughness = 0.12;
                        material.depthWrite = false;

                    }

                    material.needsUpdate = true;

                }

            });

        });

        // ======================================
        // 8. SISTEMA DE NIEVE
        // ======================================

        let glassSize = new THREE.Vector3();

        if (glassObject) {

            const glassBox = new THREE.Box3().setFromObject(glassObject);

            snowCenter.copy(glassBox.getCenter(new THREE.Vector3()));

            glassSize.copy(glassBox.getSize(new THREE.Vector3()));

            snowRadius = Math.min(
                glassSize.x,
                glassSize.y,
                glassSize.z
            ) * 0.38;

        } else {

            snowCenter.set(
                0,
                size.y * 0.15,
                0
            );

            snowRadius = Math.min(size.x, size.z) * 0.30;

            console.warn('No se encontró Material.002. Usando posición aproximada.');

        }

        if (snowRadius <= 0) {
            snowRadius = maxDimension * 0.20;
        }

        const snowGeometry = new THREE.BufferGeometry();

        const snowPositions = new Float32Array(snowCount * 3);

        snowSpeeds = new Float32Array(snowCount);
        snowDrifts = new Float32Array(snowCount);

        for (let i = 0; i < snowCount; i++) {

            const i3 = i * 3;

            const radius = snowRadius * Math.cbrt(Math.random());

            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            snowPositions[i3] =
                snowCenter.x +
                radius * Math.sin(phi) * Math.cos(theta);

            snowPositions[i3 + 1] =
                snowCenter.y +
                radius * Math.cos(phi);

            snowPositions[i3 + 2] =
                snowCenter.z +
                radius * Math.sin(phi) * Math.sin(theta);

            snowSpeeds[i] = 0.12 + Math.random() * 0.20;

            snowDrifts[i] = (Math.random() - 0.5) * 0.10;

        }

        snowGeometry.setAttribute(
            'position',
            new THREE.BufferAttribute(snowPositions, 3)
        );

        const snowMaterial = new THREE.PointsMaterial({

            color: 0xfff1d6,
            size: maxDimension * 0.005,
            transparent: true,
            opacity: 0.85,
            sizeAttenuation: true,
            depthWrite: false

        });

        snow = new THREE.Points(snowGeometry, snowMaterial);

        snow.frustumCulled = false;

        scene.add(snow);

        console.log('Nieve creada:', snowCount, 'copos');
        console.log('Centro de nieve:', snowCenter);
        console.log('Radio de nieve:', snowRadius);

        // ======================================
        // 9. PEQUEÑOS SPOTLIGHTS
        // ======================================

        const spotlightPositions = [
            [-0.20, 0, 0.05],
            [0.20, 0.25, 0.05],
            [0, 0.35, -0.10]
        ];

        spotlightPositions.forEach((position) => {

            const lightPosition = new THREE.Vector3(
                position[0] * size.x,
                position[1] * size.y,
                position[2] * size.z
            );

            const spotLight = new THREE.SpotLight(
                0xffa94d,
                10,
                maxDimension * 1.2,
                Math.PI / 4,
                0.5,
                1
            );

            spotLight.position.copy(lightPosition);

            const target = new THREE.Object3D();

            target.position.set(
                0,
                size.y * 0.05,
                0
            );

            scene.add(target);

            spotLight.target = target;
            scene.add(spotLight);

            const bulbMaterial = new THREE.MeshBasicMaterial({
                color: 0xffbd70,
                toneMapped: false
            });

            const bulb = new THREE.Mesh(
                new THREE.SphereGeometry(
                    maxDimension * 0.018,
                    16,
                    16
                ),
                bulbMaterial
            );

            bulb.position.copy(lightPosition);

            scene.add(bulb);

        });

        // ======================================
        // 10. CÁMARA Y CONTROLES
        // ======================================

        const fov = THREE.MathUtils.degToRad(camera.fov);

        const distance =
            (maxDimension / 2) / Math.tan(fov / 2);

        camera.position.set(
            0,
            size.y * 0.12,
            distance * 1.65
        );

        camera.lookAt(0, 0, 0);

        camera.near = maxDimension / 1000;
        camera.far = maxDimension * 100;

        camera.updateProjectionMatrix();

        const controls = new OrbitControls(
            camera,
            renderer.domElement
        );

        controls.enableDamping = true;
        controls.dampingFactor = 0.05;

        controls.target.set(0, 0, 0);

        controls.minDistance = distance * 0.8;
        controls.maxDistance = distance * 2.5;

        controls.update();

        console.log('Snow globe cargada correctamente.');

    },

    undefined,

    (error) => {
        console.error('Error al cargar el modelo:', error);
    }
);

// ==========================================
// 11. ANIMACIÓN
// ==========================================

const clock = new THREE.Clock();

function animate() {

    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);

    if (snow) {

        const positions = snow.geometry.attributes.position.array;

        for (let i = 0; i < snowCount; i++) {

            const i3 = i * 3;

            // Caída
            positions[i3 + 1] -= snowSpeeds[i] * delta;

            // Movimiento lateral
            positions[i3] += snowDrifts[i] * delta;

            // Reiniciar copos arriba
            if (positions[i3 + 1] < snowCenter.y - snowRadius) {

                positions[i3 + 1] =
                    snowCenter.y + snowRadius;

                const angle = Math.random() * Math.PI * 2;
                const radius = Math.sqrt(Math.random()) * snowRadius;

                positions[i3] =
                    snowCenter.x + Math.cos(angle) * radius;

                positions[i3 + 2] =
                    snowCenter.z + Math.sin(angle) * radius;

            }

        }

        snow.geometry.attributes.position.needsUpdate = true;

    }

    renderer.render(scene, camera);

}

animate();

// ==========================================
// 12. RESPONSIVE
// ==========================================

window.addEventListener('resize', () => {

    camera.aspect = window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );

    renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, 2)
    );

});

// ==========================================
// 13. INTERFAZ DE LA EXPERIENCIA
// ==========================================

const intro = document.getElementById('intro');
const letter = document.getElementById('letter');

const openGiftButton = document.getElementById('open-gift');
const openLetterButton = document.getElementById('open-letter');
const closeLetterButton = document.getElementById('close-letter');

// Abrir la snow globe
openGiftButton.addEventListener('click', () => {

    document.body.classList.add('gift-open');

    intro.classList.add('hidden');

});

// Mostrar la dedicatoria
openLetterButton.addEventListener('click', () => {

    letter.classList.remove('hidden');

});

// Volver a la snow globe
closeLetterButton.addEventListener('click', () => {

    letter.classList.add('hidden');

});
