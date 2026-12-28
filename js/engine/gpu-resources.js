/**
 * Descarte de recursos gráficos sob posse do objeto removido.
 * Object3D.clone(true) do GLTFLoader compartilha geometria, material e textura
 * com o template em cache. Não destruí-los ao trocar carro ou reiniciar cidade.
 * Materiais clonados para pintura e índices de portas gerados em runtime
 * pertencem à instância e precisam ser liberados.
 */
class GPUResourceUtils {
  static compactMeshIndices(root) {
    root?.traverse(node => {
      const geometry = node.geometry;
      const index = geometry?.index;
      if (!node.isMesh || !(index?.array instanceof Uint32Array) ||
          !(geometry.attributes.position.count <= 65535)) return;
      geometry.setIndex(new THREE.BufferAttribute(Uint16Array.from(index.array), 1));
    });
  }

  static disposeSubtree(root, {keepMaterials,keepGeometries,keepTextures,
      extraMaterials,extraTextures}={}) {
    if (!root) return;
    const geometries = new Set(), materials = new Set(), textures = new Set();
    const visit = (node, sharedParent = false) => {
      const shared = sharedParent || node.userData?.cc0SharedAsset === true;
      if (node.isInstancedMesh) node.dispose?.();
      if (node.geometry && !keepGeometries?.has(node.geometry) && !node.userData?.driverSharedGeometry &&
          (!shared || node.userData?.driverOwnedGeometry === true))
        geometries.add(node.geometry);
      const mats = node.material ?
        (Array.isArray(node.material) ? node.material : [node.material]) : [];
      for (const material of mats) {
        if (!material || keepMaterials?.has(material) || material.userData?.driverSharedMaterial) continue;
        const instancePaint = material.userData?.driverUserPaint === true;
        if (!shared || instancePaint) {
          materials.add(material);
          // A pintura personalizada compartilha o atlas de textura do GLB.
          if (!shared) {
            for (const value of Object.values(material))
              if (value?.isTexture) textures.add(value);
          }
        }
      }
      for (const child of node.children || []) visit(child, shared);
    };
    visit(root);
    // A fully evicted district may have no live mesh pointing at its atlas.
    if(extraMaterials)visit({material:extraMaterials});
    for(const texture of extraTextures||[])if(texture?.isTexture)textures.add(texture);
    textures.forEach(texture => {if(!keepTextures?.has(texture))texture.dispose();});
    materials.forEach(material => material.dispose());
    geometries.forEach(geometry => geometry.dispose());
  }
}
