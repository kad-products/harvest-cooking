import { useCallback, useRef, useState } from 'react';
import Webcam from 'react-webcam';

const videoConstraints = {
	facingMode: { ideal: 'environment' },
};

export default function Camera(): React.ReactNode {
	const webcamRef = useRef<Webcam>(null);
	const [imgSrc, setImgSrc] = useState<string>();

	const capture = useCallback(() => {
		if (!webcamRef.current) {
			return;
		}
		const imageSrc = webcamRef.current.getScreenshot();
		if (imageSrc) {
			setImgSrc(imageSrc);
		}
	}, []);

	const retake = (): void => {
		setImgSrc(undefined);
	};

	return (
		<div className="container">
			{imgSrc ? (
				<img src={imgSrc} alt="webcam" />
			) : (
				<Webcam height={300} width={300} ref={webcamRef} videoConstraints={videoConstraints} />
			)}
			<div className="btn-container">
				{imgSrc ? (
					<button type="button" onClick={retake}>
						Retake photo
					</button>
				) : (
					<button type="button" onClick={capture}>
						Capture photo
					</button>
				)}
			</div>
		</div>
	);
}
