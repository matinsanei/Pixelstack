import yaml
import sys

def clean_backup_file(input_file, output_file):
    try:
        with open(input_file, 'r') as f:
            data = yaml.safe_load(f)
    except Exception as e:
        print(f"Error loading YAML: {e}")
        sys.exit(1)

    if not data or 'items' not in data:
        print("Invalid backup format")
        sys.exit(1)

    cleaned_items = []
    # Kinds to drop completely
    dropped_kinds = [
        'Pod', 
        'ReplicaSet', 
        'EndpointSlice', 
        'Endpoints', 
        'Event', 
        'ControllerRevision'
    ]

    for item in data['items']:
        kind = item.get('kind')
        metadata = item.get('metadata', {})
        
        # 1. Skip dropped kinds
        if kind in dropped_kinds:
            continue
        
        # 2. Skip system namespaces
        ns = metadata.get('namespace')
        if ns in ['kube-system', 'local-path-storage', 'kube-public', 'kube-node-lease']:
            continue

        # 3. Clean Metadata
        # Remove fields managed by k8s or specific to the old instance
        keys_to_remove = [
            'uid', 'resourceVersion', 'creationTimestamp', 'selfLink', 
            'generation', 'ownerReferences', 'managedFields', 'finalizers'
        ]
        for key in keys_to_remove:
            if key in metadata:
                del metadata[key]
        
        # Clean annotations
        if 'annotations' in metadata:
            anns = metadata['annotations']
            # Remove specific annotations
            keys_to_del = []
            for k in anns:
                if (k.startswith('kubectl.kubernetes.io/') or 
                    k.startswith('deployment.kubernetes.io/') or
                    k.startswith('pv.kubernetes.io/') or 
                    k.startswith('volume.beta.kubernetes.io/') or
                    k.startswith('volume.kubernetes.io/')):
                    keys_to_del.append(k)
            for k in keys_to_del:
                del anns[k]

        # 4. Remove Status completely
        if 'status' in item:
            del item['status']

        # 5. Clean Spec
        if 'spec' in item:
            spec = item['spec']
            
            # Service: remove internal IPs if they might conflict or be auto-assigned
            if kind == 'Service':
                if 'clusterIPs' in spec:
                    del spec['clusterIPs']
                if 'clusterIP' in spec:
                    # Optional: remove clusterIP to let k8s assign a new one
                    # del spec['clusterIP']
                    pass

            # PVC: remove volume binding info (Top Level PVCs)
            if kind == 'PersistentVolumeClaim':
                if 'volumeName' in spec:
                    del spec['volumeName']
                if 'volumeMode' in spec:
                     pass # keep volumeMode
                
                # Use standard storage class for Minikube
                if spec.get('storageClassName') == 'fast-ssd':
                    spec['storageClassName'] = 'standard'
                if 'storageClassName' not in spec:
                     spec['storageClassName'] = 'standard'
            
            # StatefulSet: Clean volumeClaimTemplates
            if kind == 'StatefulSet':
                if 'volumeClaimTemplates' in spec:
                    for vct in spec['volumeClaimTemplates']:
                        # remove metadata clutter from template
                        if 'metadata' in vct:
                             if 'creationTimestamp' in vct['metadata']:
                                 del vct['metadata']['creationTimestamp']
                        
                        if 'status' in vct:
                            del vct['status']
                            
                        # Fix storage class
                        if 'spec' in vct:
                            vct_spec = vct['spec']
                            if vct_spec.get('storageClassName') == 'fast-ssd':
                                vct_spec['storageClassName'] = 'standard'
                            if 'volumeName' in vct_spec:
                                del vct_spec['volumeName']


        cleaned_items.append(item)

    # Wrap in List
    output_data = {
        'apiVersion': 'v1',
        'kind': 'List',
        'items': cleaned_items
    }

    with open(output_file, 'w') as f:
        yaml.dump(output_data, f, default_flow_style=False)

    print(f"Cleaned {len(cleaned_items)} resources. Saved to {output_file}")

if __name__ == "__main__":
    clean_backup_file('k8s/cluster-backup-20260210-204204.yaml', 'k8s/cluster-restore-cleaned.yaml')
