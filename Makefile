all:
	@echo "Available commands:"
	@echo "  make run   : Start local web server"
	@echo "  make bust  : Bust browser cache (bump ?v= on CSS/JS)"
	@echo "  make res   : Rebuild the lists of posts, articles and projects in res/"

.PHONY: run
run:
	python3 -m http.server 8000

.PHONY: bust
bust:
	@V=$$(date +%s); \
	sed -i -E "s#((href|src)=\"[^\":]+\.(css|js))(\?v=[0-9]+)?\"#\1?v=$$V\"#g" index.html; \
	echo "Cache busted with v=$$V"

.PHONY: res posts
res:
	./bin/generate-res

# Old name, kept so that habit still works
posts: res
