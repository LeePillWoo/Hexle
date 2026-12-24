// 하늘·태양·환경광
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { shared } from './terrain';

// shadowSize: 그림자 맵 크기 (모바일은 작게)
export function createSky(renderer: THREE.WebGLRenderer, scene: THREE.Scene, shadowSize = 2048) {
  // 태양: 고도 35°, 방위 135°
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(55), THREE.MathUtils.degToRad(135));

  const sky = new Sky();
  sky.scale.setScalar(1000);
  const su = sky.material.uniforms;
  su.turbidity.value = 3;
  su.rayleigh.value = 1.2;
  su.mieCoefficient.value = 0.005;
  su.mieDirectionalG.value = 0.8;
  su.sunPosition.value.copy(sunDir);
  // 밤·먹구름: 하늘 그림을 통째로 어둡고 푸르게 물들인다 (환경광은 세기만 줄인다)
  const veil = { value: new THREE.Color(1, 1, 1) };
  sky.material.uniforms.veil = veil;
  sky.material.fragmentShader = 'uniform vec3 veil;\n' + sky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * veil, 1.0 );');
  scene.add(sky);

  // 하늘을 환경광으로 (모델과 바다가 하늘을 반사)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  skyScene.add(sky.clone());
  scene.environment = pmrem.fromScene(skyScene).texture;
  scene.environmentIntensity = 0.6;

  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.copy(sunDir).multiplyScalar(30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 80 });
  scene.add(sun, sun.target);

  // night·storm 0~1, dusk: 해 질 녘 노을빛, flash: 번개
  const noon = new THREE.Color(0xfff0d8), gold = new THREE.Color(0xffa860), moon = new THREE.Color(0x8fb0ff), nightSky = new THREE.Color(0.05, 0.09, 0.2), grey = new THREE.Color(0.55, 0.6, 0.66);
  function setLight(night: number, storm: number, flash: number, warm: number) {
    const dusk = Math.sin(Math.min(1, night) * Math.PI), dim = 1 - storm * 0.45;
    sun.color.copy(noon).lerp(gold, dusk * 0.8).lerp(moon, night * night);
    sun.intensity = (2.4 - night * 1.6) * dim * (1 + warm * 0.25) + flash * 3;
    scene.environmentIntensity = (0.6 - night * 0.36) * dim + flash * 0.8;
    veil.value.setRGB(1, 1, 1).lerp(nightSky, night).lerp(grey, storm * 0.5 * (1 - night)).multiplyScalar(1 + flash * 0.8);
    shared.day.value = (1 - night * 0.66) * (1 - storm * 0.3) + flash * 0.4;
  }
  return { sunDir, sun, setLight };
}
